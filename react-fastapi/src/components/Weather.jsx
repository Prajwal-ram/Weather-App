import React, { useState, useEffect, useRef } from 'react'
import './Weather.css'
import clear_icon from '../assets/clear.png'
import search_icon from '../assets/search.png'
import cloud_icon from '../assets/cloud.png'
import drizzle_icon from '../assets/drizzle.png'
import humidity_icon from '../assets/humidity.png'
import rain_icon from '../assets/rain.png'
import wind_icon from '../assets/wind.png'
import snow_icon from '../assets/snow.png'

const Weather = ({ username }) => {
    const inputRef = useRef();
    const [weatherData, setWeatherData] = useState(false);
    const [loading, setLoading] = useState(false);
    const [weatherHistory, setWeatherHistory] = useState([]);

    const allIcons = {
        "01d": clear_icon,
        "01n": clear_icon,
        "02d": cloud_icon,
        "02n": cloud_icon,
        "03d": cloud_icon,
        "03n": cloud_icon,
        "04d": drizzle_icon,
        "04n": drizzle_icon,
        "09d": rain_icon,
        "09n": rain_icon,
        "10d": rain_icon,
        "10n": rain_icon,
        "13d": snow_icon,
        "13n": snow_icon,
    }

    const search = async (city) => {
        if (city === "") {
            alert("Please enter a city name");
            return;
        }
        
        setLoading(true);
        try {
            const response = await fetch(`http://localhost:8000/weather/${encodeURIComponent(city)}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    username: username
                })
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                alert(errorData.detail || 'Failed to fetch weather data');
                return;
            }
            
            const data = await response.json();
            console.log(data);
            
            const icon = allIcons[data.icon] || clear_icon;
            
            setWeatherData({
                humidity: data.humidity,
                windspeed: data.windspeed,
                temperature: data.temperature,
                location: `${data.location}, ${data.country}`,
                icon: icon,
                description: data.description,
                feels_like: data.feels_like,
                pressure: data.pressure,
                rainProbability: data.rain_probability // Use the value from backend
            });

            // Fetch updated history
            fetchWeatherHistory();

        } catch (error) {
            setWeatherData(false);
            console.error("Error fetching weather data:", error);
            alert("Failed to fetch weather data. Please check if the backend server is running.");
        } finally {
            setLoading(false);
        }
    }

    const getCurrentLocationWeather = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    setLoading(true);
                    
                    try {
                        const response = await fetch(`http://localhost:8000/weather/coordinates/${latitude}/${longitude}`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                username: username
                            })
                        });
                        
                        if (!response.ok) {
                            const errorData = await response.json();
                            alert(errorData.detail || 'Failed to fetch weather data');
                            return;
                        }
                        
                        const data = await response.json();
                        const icon = allIcons[data.icon] || clear_icon;
                        
                        setWeatherData({
                            humidity: data.humidity,
                            windspeed: data.windspeed,
                            temperature: data.temperature,
                            location: `${data.location}, ${data.country}`,
                            icon: icon,
                            description: data.description,
                            feels_like: data.feels_like,
                            pressure: data.pressure,
                            rainProbability: data.rain_probability // Use the value from backend
                        });
                        
                        // Fetch updated history
                        fetchWeatherHistory();
                        
                    } catch (error) {
                        console.error("Error fetching weather data:", error);
                        alert("Failed to fetch weather data for current location");
                    } finally {
                        setLoading(false);
                    }
                },
                (error) => {
                    console.error("Geolocation error:", error);
                    alert("Unable to get your location. Please search for a city manually.");
                }
            );
        } else {
            alert("Geolocation is not supported by this browser.");
        }
    }

    const fetchWeatherHistory = async () => {
        try {
            const response = await fetch(`http://localhost:8000/weather-history/${username}?limit=5`);
            if (response.ok) {
                const data = await response.json();
                setWeatherHistory(data.history);
            }
        } catch (error) {
            console.error("Error fetching weather history:", error);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            search(inputRef.current.value);
        }
    }

    useEffect(() => {
        if (username) {
            search("bangalore");
            fetchWeatherHistory();
        }
    }, [username])

    return (
        <div className='weather'>
            <div className="search-bar">
                <input 
                    ref={inputRef} 
                    type="text" 
                    placeholder="Search city" 
                    onKeyPress={handleKeyPress}
                    disabled={loading}
                />
                <img 
                    src={search_icon} 
                    alt="search" 
                    onClick={() => search(inputRef.current.value)}
                    style={{ opacity: loading ? 0.5 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
                />
            </div>
            
            <button 
                className="current-location-btn"
                onClick={getCurrentLocationWeather}
                disabled={loading}
                style={{ opacity: loading ? 0.5 : 1 }}
            >
                📍 Current Location
            </button>
            
            {loading && (
                <div className="loading-text">
                    Loading weather data...
                </div>
            )}
            
            {weatherData && !loading ? (
                <>
                    <img src={weatherData.icon} alt="" className='weather-icon' />
                    <p className='temperature'>{weatherData.temperature}°C</p>
                    <p className='location'>{weatherData.location}</p>
                    <p className='weather-description'>{weatherData.description}</p>
                    <p className='feels-like'>Feels like {weatherData.feels_like}°C</p>
                    
                    <div className="weather-data">
                        <div className="col">
                            <img src={humidity_icon} alt='humidity' />
                            <div className="data-content">
                                <p>{weatherData.humidity}%</p>
                                <span>Humidity</span>
                            </div>
                        </div>
                        <div className="col">
                            <img src={wind_icon} alt='wind' />
                            <div className="data-content">
                                <p>{weatherData.windspeed} m/s</p>
                                <span>Wind Speed</span>
                            </div>
                        </div>
                    </div>
                    
                    <div className="weather-data-four">
                        <div className="col">
                            <img src={drizzle_icon} alt='rain probability' />
                            <p>{weatherData.rainProbability}%</p>
                            <span>Rain Chance</span>
                        </div>
                        <div className="col">
                            <div style={{ 
                                width: '28px', 
                                height: '28px', 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center',
                                fontSize: '20px'
                            }}>
                                🌡️
                            </div>
                            <p>{weatherData.pressure} hPa</p>
                            <span>Pressure</span>
                        </div>
                    </div>
                </>
            ) : !loading ? <></> : null}
        </div>
    )
}

export default Weather