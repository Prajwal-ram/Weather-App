import React, { useState, useEffect } from 'react';
import './Login.css';

const Login = ({ onLogin }) => {
  const [isSignup, setIsSignup] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Load Google Sign-In script
  useEffect(() => {
    const loadGoogleScript = () => {
      // Remove existing script if it exists
      const existingScript = document.getElementById('google-signin-script');
      if (existingScript) {
        existingScript.remove();
      }

      const script = document.createElement('script');
      script.id = 'google-signin-script';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initializeGoogle;
      document.body.appendChild(script);
    };

    const initializeGoogle = () => {
      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
      
      if (!clientId) {
        console.error('VITE_GOOGLE_CLIENT_ID is not set in environment variables');
        return;
      }

      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleResponse,
          auto_select: false,
          cancel_on_tap_outside: true
        });

        // Wait a bit for the button container to be ready
        setTimeout(() => {
          const buttonContainer = document.getElementById('google-signin-button');
          if (buttonContainer) {
            // Clear any existing button
            buttonContainer.innerHTML = '';
            window.google.accounts.id.renderButton(
              buttonContainer,
              { 
                theme: 'outline', 
                size: 'large',
                width: buttonContainer.offsetWidth,
                text: 'signin_with',
                shape: 'rectangular'
              }
            );
          }
        }, 100);
      }
    };

    // Add a small delay to ensure DOM is ready
    setTimeout(loadGoogleScript, 100);

    // Cleanup function
    return () => {
      const script = document.getElementById('google-signin-script');
      if (script) {
        script.remove();
      }
    };
  }, [isSignup]); // Re-run when switching between login/signup

  const handleGoogleResponse = async (response) => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8000/auth/google', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          credential: response.credential
        })
      });

      const data = await res.json();

      if (res.ok) {
        // Pass just the username string, not the entire user object
        onLogin(data.user.username);
      } else {
        setError(data.detail || 'Google authentication failed');
      }
    } catch (error) {
      console.error('Google auth error:', error);
      setError('Failed to authenticate with Google');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError(''); 
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    
    if (!formData.username || !formData.password) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:8000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: formData.username,
          password: formData.password
        })
      });

      const data = await response.json();

      if (response.ok) {
        // Pass just the username string, not the entire user object
        onLogin(data.user.username);
      } else {
        setError(data.detail || 'Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    
    if (!formData.username || !formData.password || !formData.confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:8000/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: formData.username,
          password: formData.password
        })
      });

      const data = await response.json();

      if (response.ok) {
        alert('Account created successfully! You are now logged in.');
        // Pass just the username string, not the entire user object
        onLogin(data.user.username);
      } else {
        setError(data.detail || 'Signup failed');
      }
    } catch (error) {
      console.error('Signup error:', error);
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsSignup(!isSignup);
    setFormData({ username: '', password: '', confirmPassword: '' });
    setError('');
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1 className="app-title">WeatherApp</h1>
        <h2>{isSignup ? 'Sign Up' : 'Login'}</h2>
        
        {/* Google Sign-In Button */}
        <div className="google-auth-section">
          <div id="google-signin-button" style={{ marginBottom: '20px' }}></div>
          
          <div className="divider">
            <span>or</span>
          </div>
        </div>
        
        <form onSubmit={isSignup ? handleSignup : handleLogin}>
          <div className="form-group">
            <input
              type="text"
              name="username"
              placeholder="Username"
              value={formData.username}
              onChange={handleInputChange}
              required
              disabled={loading}
            />
          </div>
          
          <div className="form-group">
            <input
              type="password"
              name="password"
              placeholder="Password"
              value={formData.password}
              onChange={handleInputChange}
              required
              disabled={loading}
            />
          </div>
          
          {isSignup && (
            <div className="form-group">
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm Password"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
                disabled={loading}
              />
            </div>
          )}
          
          {error && <div className="error-message">{error}</div>}
          
          <button 
            type="submit" 
            className="submit-btn"
            disabled={loading}
            style={{ opacity: loading ? 0.6 : 1 }}
          >
            {loading ? (isSignup ? 'Creating Account...' : 'Logging in...') : (isSignup ? 'Sign Up' : 'Login')}
          </button>
        </form>
        
        <div className="toggle-mode">
          <p>
            {isSignup ? 'Already have an account? ' : "Don't have an account? "}
            <span onClick={toggleMode} className="toggle-link">
              {isSignup ? 'Login' : 'Sign Up'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;