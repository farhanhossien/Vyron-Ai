import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={spinnerContainerStyle}>
        <div style={spinnerStyle}></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Simple inline styles for centered spinner
const spinnerContainerStyle = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  height: '100vh',
  backgroundColor: '#0d0d0d',
};

const spinnerStyle = {
  width: '40px',
  height: '40px',
  border: '4px solid rgba(255, 255, 255, 0.1)',
  borderTop: '4px solid #10a37f',
  borderRadius: '50%',
  animation: 'spin 1s linear infinite',
};

// Add raw keyframes rule to style block
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
}

export default ProtectedRoute;
