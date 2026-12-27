import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { resendCode, verifyEmail } from '../store/authSlice';

export default function VerifyPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pendingEmail, status, error, message, token } = useSelector((state) => state.auth);
  const [code, setCode] = useState('');

  useEffect(() => {
    if (token) navigate('/dashboard');
  }, [token, navigate]);

  const submit = async (event) => {
    event.preventDefault();
    const result = await dispatch(verifyEmail({ email: pendingEmail, code }));
    if (verifyEmail.fulfilled.match(result)) navigate('/dashboard');
  };

  return (
    <AuthLayout eyebrow="One last step" title="Check your email" subtitle={`Enter the 6-digit code for ${pendingEmail || 'your email address'}. If it did not arrive, use the resend option below.`}>
      <form className="auth-form" onSubmit={submit}>
        {error && <div className="alert alert-error">{error}</div>}
        {message && !error && <div className="alert alert-success">{message}</div>}
        <label>
          Verification code
          <input className="code-input" type="text" inputMode="numeric" required pattern="[0-9]{6}" maxLength="6" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" />
        </label>
        <button className="button button-full" disabled={status === 'loading' || code.length !== 6}>
          {status === 'loading' ? 'Verifying...' : 'Verify email'}
        </button>
      </form>
      <button className="text-button" type="button" onClick={() => dispatch(resendCode(pendingEmail))} disabled={!pendingEmail || status === 'loading'}>
        {status === 'loading' ? 'Sending...' : 'Didn’t receive it? Resend OTP'}
      </button>
    </AuthLayout>
  );
}
