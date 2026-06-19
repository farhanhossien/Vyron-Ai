import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load remembered email on mount
  useEffect(() => {
    const savedEmail = localStorage.getItem('rememberedEmail');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await login(email, password);
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', email);
      } else {
        localStorage.removeItem('rememberedEmail');
      }
      navigate('/');
    } catch (err) {
      setError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-container">
      <style>{`
        .login-container {
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
          background-color: #0d0d0d;
          font-family: system-ui, -apple-system, sans-serif;
          color: #e8e8e8;
          padding: 20px;
        }
        .login-card {
          width: 100%;
          max-width: 400px;
          background-color: #1a1a1a;
          border: 1px solid #2a2a2a;
          border-radius: 12px;
          padding: 40px 30px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
        }
        .login-title {
          font-size: 24px;
          font-weight: 600;
          text-align: center;
          margin-bottom: 8px;
          color: #ffffff;
        }
        .login-subtitle {
          font-size: 14px;
          color: #8e8e93;
          text-align: center;
          margin-bottom: 30px;
        }
        .form-group {
          margin-bottom: 20px;
          position: relative;
        }
        .form-label {
          display: block;
          font-size: 13px;
          font-weight: 500;
          margin-bottom: 8px;
          color: #c5c5d2;
        }
        .input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }
        .form-input {
          width: 100%;
          background-color: #111111;
          border: 1px solid #2a2a2a;
          border-radius: 8px;
          padding: 12px 16px;
          color: #ffffff;
          font-size: 14px;
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .form-input:focus {
          border-color: #10a37f;
          box-shadow: 0 0 0 2px rgba(16, 163, 127, 0.2);
        }
        .password-toggle {
          position: absolute;
          right: 12px;
          background: none;
          border: none;
          color: #8e8e93;
          cursor: pointer;
          font-size: 12px;
          padding: 4px;
        }
        .password-toggle:hover {
          color: #ffffff;
        }
        .form-options {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          font-size: 13px;
        }
        .remember-me {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          color: #c5c5d2;
        }
        .remember-me input {
          accent-color: #10a37f;
          cursor: pointer;
        }
        .submit-btn {
          width: 100%;
          background-color: #10a37f;
          color: #ffffff;
          border: none;
          border-radius: 8px;
          padding: 12px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: background-color 0.2s ease;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
        }
        .submit-btn:hover:not(:disabled) {
          background-color: #0e8c6d;
        }
        .submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .error-message {
          background-color: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.2);
          color: #ef4444;
          font-size: 13px;
          padding: 10px 12px;
          border-radius: 6px;
          margin-bottom: 20px;
          text-align: center;
        }
        .register-link {
          text-align: center;
          margin-top: 24px;
          font-size: 13px;
          color: #8e8e93;
        }
        .register-link a {
          color: #10a37f;
          text-decoration: none;
          font-weight: 500;
          margin-left: 4px;
        }
        .register-link a:hover {
          text-decoration: underline;
        }
        .btn-spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top: 2px solid #ffffff;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      <div className="login-card">
        <h1 className="login-title">Welcome back</h1>
        <p className="login-subtitle">Sign in to your FreeChat account</p>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <div className="input-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="form-options">
            <label className="remember-me">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember me
            </label>
          </div>

          <button type="submit" className="submit-btn" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <div className="btn-spinner"></div>
                Signing In...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <p className="register-link">
          Don't have an account?
          <Link to="/register">Sign up</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
