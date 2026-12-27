import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import api from '../api/axios';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [complete, setComplete] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const requestCode = async (event) => {
    event?.preventDefault();
    setStatus('loading');
    setError('');
    setMessage('');
    try {
      const response = await api.post('/auth/forgot-password', { email });
      setCodeSent(true);
      setMessage(response.data.message);
      setStatus('idle');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not send reset code. Please try again.');
      setStatus('idle');
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setStatus('loading');
    setError('');
    setMessage('');
    try {
      const response = await api.post('/auth/reset-password', { email, code, password });
      setMessage(response.data.message);
      setComplete(true);
      setStatus('idle');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not reset password. Please try again.');
      setStatus('idle');
    }
  };

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title={complete ? 'Password updated' : 'Forgot your password?'}
      subtitle={complete
        ? 'Your account is secure with the new password.'
        : 'We will email a one-time reset code to your account email.'}
    >
      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {complete ? (
        <Link className="button button-full" to="/login">Return to log in</Link>
      ) : !codeSent ? (
        <form className="auth-form" onSubmit={requestCode}>
          <label>
            Account email address
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <button className="button button-full" disabled={status === 'loading'}>
            {status === 'loading' ? 'Sending code...' : 'Send reset code'}
          </button>
        </form>
      ) : (
        <>
          <form className="auth-form" onSubmit={resetPassword}>
            <label>
              Reset code sent to
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              6-digit reset code
              <input className="code-input" type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength="6" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
            </label>
            <label>
              New password
              <input type="password" autoComplete="new-password" required minLength="8" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
            </label>
            <button className="button button-full" disabled={status === 'loading' || code.length !== 6}>
              {status === 'loading' ? 'Updating password...' : 'Reset password'}
            </button>
          </form>
          <button className="text-button" type="button" onClick={requestCode} disabled={status === 'loading'}>
            {status === 'loading' ? 'Sending...' : 'Didn’t receive the code? Resend OTP'}
          </button>
        </>
      )}

      {!complete && <p className="auth-switch"><Link to="/login">Back to log in</Link></p>}
    </AuthLayout>
  );
}
