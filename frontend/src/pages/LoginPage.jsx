import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { clearAuthMessage, login } from '../store/authSlice';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { status, error, token } = useSelector((state) => state.auth);
  const [form, setForm] = useState({ email: '', password: '' });

  useEffect(() => {
    dispatch(clearAuthMessage());
  }, [dispatch]);

  useEffect(() => {
    if (token) navigate('/dashboard');
  }, [token, navigate]);

  const submit = (event) => {
    event.preventDefault();
    dispatch(login(form));
  };

  return (
    <AuthLayout eyebrow="Welcome back" title="Log in to Annapurna" subtitle="Your table is ready when you are.">
      <form className="auth-form" onSubmit={submit}>
        {error && <div className="alert alert-error">{error}</div>}
        <label>
          Email address
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
        </label>
        <label>
          Password
          <input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" />
        </label>
        <button className="button button-full" disabled={status === 'loading'}>
          {status === 'loading' ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p className="auth-switch"><Link to="/forgot-password">Forgot your password?</Link></p>
      <p className="auth-switch">New to Annapurna? <Link to="/register">Create an account</Link></p>
    </AuthLayout>
  );
}
