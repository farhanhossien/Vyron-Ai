import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Validation States
  const [emailError, setEmailError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper validation
  const validateEmail = (val) => {
    setEmail(val);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!val) {
      setEmailError('Email is required');
    } else if (!emailRegex.test(val)) {
      setEmailError('Please enter a valid email address');
    } else {
      setEmailError('');
    }
  };

  const validateUsername = (val) => {
    setUsername(val);
    const usernameRegex = /^[a-zA-Z0-9]*$/;
    if (!val) {
      setUsernameError('Username is required');
    } else if (val.length < 3 || val.length > 20) {
      setUsernameError('Username must be 3-20 characters long');
    } else if (!usernameRegex.test(val)) {
      setUsernameError('Username can only contain alphanumeric characters');
    } else {
      setUsernameError('');
    }
  };

  const getPasswordStrength = (pass) => {
    if (!pass) return { label: '', color: '', percent: 0 };
    if (pass.length < 8) return { label: 'Too short', color: '#ef4444', percent: 20 };

    let score = 0;
    if (/[a-z]/.test(pass)) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^a-zA-Z0-9]/.test(pass)) score++;

    if (score <= 2) return { label: 'Weak', color: '#f59e0b', percent: 50 };
    if (score === 3) return { label: 'Medium', color: '#3b82f6', percent: 75 };
    return { label: 'Strong', color: '#10a37f', percent: 100 };
  };

  const handlePasswordChange = (val) => {
    setPassword(val);
    if (!val) {
      setPasswordError('Password is required');
    } else if (val.length < 8) {
      setPasswordError('Password must be at least 8 characters long');
    } else {
      setPasswordError('');
    }

    if (confirmPassword && val !== confirmPassword) {
      setConfirmError('Passwords do not match');
    } else {
      setConfirmError('');
    }
  };

  const handleConfirmPasswordChange = (val) => {
    setConfirmPassword(val);
    if (!val) {
      setConfirmError('Please confirm your password');
    } else if (val !== password) {
      setConfirmError('Passwords do not match');
    } else {
      setConfirmError('');
    }
  };

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError('');
    setSuccessMessage('');

    // Final Validation check
    validateEmail(email);
    validateUsername(username);
    handlePasswordChange(password);
    handleConfirmPasswordChange(confirmPassword);

    if (emailError || usernameError || passwordError || confirmError) {
      return;
    }

    setIsSubmitting(true);
    try {
      await register(email, username, password);
      setSuccessMessage('Registration successful! Redirecting to login...');
      setTimeout(() => {
        navigate('/login', { state: { message: 'Registration successful. Please sign in.' } });
      }, 2000);
    } catch (err) {
      setGeneralError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="register-container">
      <style>{`
        .register-container {
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 100vh;
          background-color: #0d0d0d;
          font-family: system-ui, -apple-system, sans-serif;
          color: #e8e8e8;
          padding: 20px;
        }
        .register-card {
          width: 100%;
          max-width: 440px;
          background-color: #1a1a1a;
          border: 1px solid #2a2a2a;
          border-radius: 12px;
          padding: 30px 25px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
        }
        .register-title {
          font-size: 24px;
          font-weight: 600;
          text-align: center;
          margin-bottom: 8px;
          color: #ffffff;
        }
        .register-subtitle {
          font-size: 14px;
          color: #8e8e93;
          text-align: center;
          margin-bottom: 25px;
        }
        .form-group {
          margin-bottom: 18px;
          position: relative;
        }
        .form-label {
          display: flex;
          justify-content: space-between;
          font-size: 13px;
          font-weight: 500;
          margin-bottom: 6px;
          color: #c5c5d2;
        }
        .char-count {
          font-size: 11px;
          color: #8e8e93;
        }
        .form-input {
          width: 100%;
          background-color: #111111;
          border: 1px solid #2a2a2a;
          border-radius: 8px;
          padding: 10px 14px;
          color: #ffffff;
          font-size: 14px;
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .form-input:focus {
          border-color: #10a37f;
          box-shadow: 0 0 0 2px rgba(16, 163, 127, 0.2);
        }
        .error-text {
          font-size: 12px;
          color: #ef4444;
          margin-top: 4px;
        }
        .strength-container {
          margin-top: 8px;
        }
        .strength-bar-bg {
          height: 4px;
          background-color: #2a2a2a;
          border-radius: 2px;
          width: 100%;
          overflow: hidden;
          margin-bottom: 4px;
        }
        .strength-bar-fill {
          height: 100%;
          transition: width 0.3s ease, background-color 0.3s ease;
        }
        .strength-label {
          font-size: 11px;
          color: #8e8e93;
          display: flex;
          justify-content: space-between;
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
          margin-top: 24px;
        }
        .submit-btn:hover:not(:disabled) {
          background-color: #0e8c6d;
        }
        .submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .alert-error {
          background-color: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.2);
          color: #ef4444;
          font-size: 13px;
          padding: 10px 12px;
          border-radius: 6px;
          margin-bottom: 20px;
          text-align: center;
        }
        .alert-success {
          background-color: rgba(16, 163, 127, 0.1);
          border: 1px solid rgba(16, 163, 127, 0.2);
          color: #10a37f;
          font-size: 13px;
          padding: 10px 12px;
          border-radius: 6px;
          margin-bottom: 20px;
          text-align: center;
        }
        .login-link {
          text-align: center;
          margin-top: 20px;
          font-size: 13px;
          color: #8e8e93;
        }
        .login-link a {
          color: #10a37f;
          text-decoration: none;
          font-weight: 500;
          margin-left: 4px;
        }
        .login-link a:hover {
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

      <div className="register-card">
        <h1 className="register-title">Create your account</h1>
        <p className="register-subtitle">Get started with a free FreeChat account</p>

        {generalError && <div className="alert-error">{generalError}</div>}
        {successMessage && <div className="alert-success">{successMessage}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => validateEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
            {emailError && <div className="error-text">{emailError}</div>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="username">
              Username
              <span className="char-count">{username.length}/20</span>
            </label>
            <input
              id="username"
              type="text"
              className="form-input"
              value={username}
              onChange={(e) => validateUsername(e.target.value)}
              placeholder="username"
              maxLength={20}
              required
            />
            {usernameError && <div className="error-text">{usernameError}</div>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => handlePasswordChange(e.target.value)}
              placeholder="Minimum 8 characters"
              required
            />
            {passwordError && <div className="error-text">{passwordError}</div>}
            
            {password && (
              <div className="strength-container">
                <div className="strength-bar-bg">
                  <div
                    className="strength-bar-fill"
                    style={{
                      width: `${strength.percent}%`,
                      backgroundColor: strength.color,
                    }}
                  ></div>
                </div>
                <div className="strength-label">
                  <span>Password Strength:</span>
                  <span style={{ color: strength.color, fontWeight: 'bold' }}>{strength.label}</span>
                </div>
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="confirm-password">Confirm Password</label>
            <input
              id="confirm-password"
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => handleConfirmPasswordChange(e.target.value)}
              placeholder="Re-enter password"
              required
            />
            {confirmError && <div className="error-text">{confirmError}</div>}
          </div>

          <button type="submit" className="submit-btn" disabled={isSubmitting || !!emailError || !!usernameError || !!passwordError || !!confirmError}>
            {isSubmitting ? (
              <>
                <div className="btn-spinner"></div>
                Creating Account...
              </>
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        <p className="login-link">
          Already have an account?
          <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
