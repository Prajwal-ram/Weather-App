import React, { useState, useEffect } from 'react'
import Weather from './components/Weather'
import Login from './components/login'

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState('');

  useEffect(() => {
    const savedUser = sessionStorage.getItem('currentUser');
    if (savedUser) {
      setIsLoggedIn(true);
      setCurrentUser(savedUser);
    }
  }, []);

  const handleLogin = (username) => {
    setIsLoggedIn(true);
    setCurrentUser(username);
    sessionStorage.setItem('currentUser', username);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentUser('');
    sessionStorage.removeItem('currentUser');
  };

  return (
    <div className='app'>
      {isLoggedIn ? (
        <div>
          <div style={{ 
            position: 'absolute', 
            top: '20px', 
            right: '20px', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '15px',
            background: 'rgba(255, 255, 255, 0.9)',
            padding: '10px 20px',
            borderRadius: '25px',
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.1)'
          }}>
            <span style={{ 
              color: '#333', 
              fontWeight: '600',
              fontSize: '14px' 
            }}>
              Welcome, {currentUser}!
            </span>
            <button 
              onClick={handleLogout}
              style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                border: 'none',
                padding: '8px 15px',
                borderRadius: '15px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '600'
              }}
            >
              Logout
            </button>
          </div>
          <Weather username={currentUser} />
        </div>
      ) : (
        <Login onLogin={handleLogin} />
      )}
    </div>
  )
}

export default App