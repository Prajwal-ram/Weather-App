from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import httpx
import os
from dotenv import load_dotenv
from pydantic import BaseModel
from supabase import create_client, Client
from typing import Optional
from google.oauth2 import id_token
from google.auth.transport import requests
import json

load_dotenv() #Load the environment variables

app = FastAPI(title="Weather API", description="Weather data API using OpenWeatherMap")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],    
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Get API key from environment variable
OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY")
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")

if not OPENWEATHER_API_KEY:
    raise ValueError("OPENWEATHER_API_KEY environment variable is required")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError("SUPABASE_URL and SUPABASE_KEY environment variables are required")

if not GOOGLE_CLIENT_ID:
    raise ValueError("GOOGLE_CLIENT_ID environment variable is required")

# Initialize Supabase client
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Pydantic models for request bodies
class LoginRequest(BaseModel):
    username: str
    password: str

class SignupRequest(BaseModel):
    username: str
    password: str

class GoogleAuthRequest(BaseModel):
    credential: str

class WeatherRequest(BaseModel):
    username: str
    rainProbability: Optional[float] = None  # Make it optional

@app.get("/")
async def root():
    return {"message": "Weather API is running!"}

@app.post("/auth/login")
async def login(login_data: LoginRequest):
    """
    Login user with username/password
    """
    try:
        response = supabase.table("users").select("*").eq("username", login_data.username).eq("password", login_data.password).execute()
        
        if response.data:
            user = response.data[0]
            return {
                "success": True,
                "message": "Login successful",
                "user": {
                    "id": user["id"],
                    "username": user["username"],
                    "email": user.get("email"),
                    "auth_type": "regular"
                }
            }
        else:
            raise HTTPException(status_code=401, detail="Invalid username or password")
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Login failed: {str(e)}")

@app.post("/auth/google")
async def google_auth(auth_data: GoogleAuthRequest):
    """
    Authenticate user with Google OAuth
    """
    try:
        # Verify the Google ID token
        idinfo = id_token.verify_oauth2_token(
            auth_data.credential, 
            requests.Request(), 
            GOOGLE_CLIENT_ID
        )
        
        # Extract user info from Google token
        google_id = idinfo['sub']
        email = idinfo['email']
        name = idinfo['name']
        picture = idinfo.get('picture', '')
        
        # Check if user already exists (by google_id or email)
        existing_user = supabase.table("users").select("*").or_(
            f"google_id.eq.{google_id},email.eq.{email}"
        ).execute()
        
        if existing_user.data:
            # User exists, update their info and login
            user = existing_user.data[0]
            
            # Update user info in case it changed
            try:
                supabase.table("users").update({
                    "name": name,
                    "picture_url": picture,
                    # Remove last_login update for now to avoid RLS issues
                }).eq("id", user["id"]).execute()
            except Exception as update_error:
                print(f"Warning: Could not update user info: {update_error}")
                # Continue with login even if update fails
            
            return {
                "success": True,
                "message": "Login successful",
                "user": {
                    "id": user["id"],
                    "username": user["username"] or email.split("@")[0],
                    "email": email,
                    "name": name,
                    "picture": picture,
                    "auth_type": "google"
                }
            }
        else:
            # New user, create account
            username = email.split("@")[0]  # Use email prefix as username
            
            # Make sure username is unique
            counter = 1
            base_username = username
            while True:
                try:
                    existing_username = supabase.table("users").select("username").eq("username", username).execute()
                    if not existing_username.data:
                        break
                    username = f"{base_username}{counter}"
                    counter += 1
                except Exception as check_error:
                    print(f"Warning: Could not check username uniqueness: {check_error}")
                    # Use a random suffix if we can't check
                    import random
                    username = f"{base_username}{random.randint(1000, 9999)}"
                    break
            
            # Insert new user
            try:
                new_user = supabase.table("users").insert({
                    "username": username,
                    "email": email,
                    "name": name,
                    "google_id": google_id,
                    "picture_url": picture,
                    "auth_type": "google",
                    "password": None  # No password for Google users
                }).execute()
                
                if new_user.data:
                    user = new_user.data[0]
                    return {
                        "success": True,
                        "message": "Account created and login successful",
                        "user": {
                            "id": user["id"],
                            "username": user["username"],
                            "email": email,
                            "name": name,
                            "picture": picture,
                            "auth_type": "google"
                        }
                    }
                else:
                    raise HTTPException(status_code=500, detail="Failed to create account - no data returned")
            except Exception as insert_error:
                print(f"Error creating user: {insert_error}")
                raise HTTPException(status_code=500, detail=f"Failed to create account: {str(insert_error)}")
                
    except ValueError as e:
        # Invalid token
        raise HTTPException(status_code=401, detail="Invalid Google token")
    except Exception as e:
        print(f"Google auth error: {e}")
        raise HTTPException(status_code=500, detail=f"Google authentication failed: {str(e)}")
    

@app.post("/auth/signup")
async def signup(signup_data: SignupRequest):
    """
    Register new user with username/password
    """
    try:
        # Check if username already exists
        existing_user = supabase.table("users").select("username").eq("username", signup_data.username).execute()
        
        if existing_user.data:
            raise HTTPException(status_code=400, detail="Username already exists")
        
        # Insert new user
        response = supabase.table("users").insert({
            "username": signup_data.username,
            "password": signup_data.password,
            "auth_type": "regular"
        }).execute()
        
        if response.data:
            user = response.data[0]
            return {
                "success": True,
                "message": "Account created successfully",
                "user": {
                    "id": user["id"],
                    "username": user["username"],
                    "auth_type": "regular"
                }
            }
        else:
            raise HTTPException(status_code=500, detail="Failed to create account")
            
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Signup failed: {str(e)}")

# Function to calculate rain probability based on humidity and weather conditions
def calculate_rain_probability(humidity: int, weather_main: str, clouds: int = 50) -> int:
    """
    Calculate rain probability based on weather conditions
    """
    base_probability = 0
    
    # Base probability from weather condition
    weather_lower = weather_main.lower()
    if any(word in weather_lower for word in ['rain', 'drizzle']):
        base_probability = 85
    elif 'thunderstorm' in weather_lower:
        base_probability = 95
    elif 'cloud' in weather_lower:
        base_probability = 45 if humidity > 80 else 25
    elif 'clear' in weather_lower:
        base_probability = 15 if humidity > 85 else 5
    else:
        base_probability = 20
    
    # Adjust based on humidity
    if humidity > 90:
        base_probability += 10
    elif humidity > 70:
        base_probability += 5
    elif humidity < 40:
        base_probability -= 10
    
    # Adjust based on cloud coverage
    if clouds > 80:
        base_probability += 15
    elif clouds > 50:
        base_probability += 8
    
    return max(0, min(100, base_probability))

async def save_weather_to_db(weather_data: dict, username: str):
    """
    Save weather search data to database
    """
    try:
        # Get user_id from username
        user_response = supabase.table("users").select("id").eq("username", username).execute()
        user_id = user_response.data[0]["id"] if user_response.data else None
        
        # Prepare weather data for database
        weather_record = {
            "user_id": user_id,
            "username": username,
            "city": weather_data["location"].split(",")[0].strip(),  # Extract city name
            "country": weather_data["country"],
            "temperature": weather_data["temperature"],
            "feels_like": weather_data["feels_like"],
            "humidity": weather_data["humidity"],
            "windspeed": weather_data["windspeed"],
            "pressure": weather_data["pressure"],
            "description": weather_data["description"],
            "weather_icon": weather_data.get("icon_code", "01d"),
            "rain_probability": weather_data.get("rain_probability", 0)
        }
        
        # Insert into database
        supabase.table("weather_searches").insert(weather_record).execute()
        
    except Exception as e:
        print(f"Error saving weather data: {str(e)}")
        # Don't raise exception here - weather should still work even if saving fails

@app.post("/weather/{city}")
async def get_weather(city: str, weather_request: WeatherRequest):
    """
    Get weather data for a specific city and save to database
    """
    if not city or city.strip() == "":
        raise HTTPException(status_code=400, detail="City name cannot be empty")
    
    try:
        url = f"https://api.openweathermap.org/data/2.5/weather?q={city}&units=metric&appid={OPENWEATHER_API_KEY}"
        
        async with httpx.AsyncClient() as client:
            response = await client.get(url)
            
        if response.status_code == 404:
            raise HTTPException(status_code=404, detail="City not found")
        elif response.status_code == 401:
            raise HTTPException(status_code=401, detail="Invalid API key")
        elif response.status_code != 200:
            raise HTTPException(status_code=response.status_code, detail="Weather service unavailable")
            
        data = response.json()
        
        # Calculate rain probability
        rain_prob = calculate_rain_probability(
            data["main"]["humidity"],
            data["weather"][0]["main"],
            data.get("clouds", {}).get("all", 50)
        )
        
        # Format the response data
        weather_response = {
            "temperature": round(data["main"]["temp"]),
            "location": data["name"],
            "country": data["sys"]["country"],
            "humidity": data["main"]["humidity"],
            "windspeed": data["wind"]["speed"],
            "description": data["weather"][0]["description"],
            "icon": data["weather"][0]["icon"],
            "icon_code": data["weather"][0]["icon"],
            "feels_like": round(data["main"]["feels_like"]),
            "pressure": data["main"]["pressure"],
            "clouds": data.get("clouds", {}).get("all", 50),
            "rain_probability": rain_prob
        }
        
        # Save to database
        await save_weather_to_db(weather_response, weather_request.username)
        
        return weather_response
        
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Unable to connect to weather service")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.post("/weather/coordinates/{lat}/{lon}")
async def get_weather_by_coordinates(lat: float, lon: float, weather_request: WeatherRequest):
    """
    Get weather data by latitude and longitude and save to database
    """
    try:
        url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&units=metric&appid={OPENWEATHER_API_KEY}"
        
        async with httpx.AsyncClient() as client:
            response = await client.get(url)
            
        if response.status_code != 200:
            raise HTTPException(status_code=response.status_code, detail="Weather service unavailable")
            
        data = response.json()
        
        # Calculate rain probability
        rain_prob = calculate_rain_probability(
            data["main"]["humidity"],
            data["weather"][0]["main"],
            data.get("clouds", {}).get("all", 50)
        )
        
        weather_response = {
            "temperature": round(data["main"]["temp"]),
            "location": data["name"],
            "country": data["sys"]["country"],
            "humidity": data["main"]["humidity"],
            "windspeed": data["wind"]["speed"],
            "description": data["weather"][0]["description"],
            "icon": data["weather"][0]["icon"],
            "icon_code": data["weather"][0]["icon"],
            "feels_like": round(data["main"]["feels_like"]),
            "pressure": data["main"]["pressure"],
            "clouds": data.get("clouds", {}).get("all", 50),
            "rain_probability": rain_prob
        }
        
        # Save to database
        await save_weather_to_db(weather_response, weather_request.username)
        
        return weather_response
        
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Unable to connect to weather service")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/weather-history/{username}")
async def get_weather_history(username: str, limit: int = 10):
    """
    Get weather search history for a user
    """
    try:
        response = supabase.table("weather_searches").select("*").eq("username", username).order("search_timestamp", desc=True).limit(limit).execute()
        
        return {
            "success": True,
            "history": response.data
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch weather history: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=True)