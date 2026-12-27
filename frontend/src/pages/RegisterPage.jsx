import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { clearAuthMessage, register } from '../store/authSlice';

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { status, error } = useSelector((state) => state.auth);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'customer',
    phone: '',
    organizationName: '',
    address: ''
  });
  const needsOrganization = form.role !== 'customer';

  useEffect(() => {
    dispatch(clearAuthMessage());
  }, [dispatch]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await dispatch(register(form));
    if (register.fulfilled.match(result) || result.payload?.verificationPending) navigate('/verify-email');
  };

  return (
    <AuthLayout eyebrow="Join Annapurna" title="Create your account" subtitle="Choose how you will use the food-sharing network.">
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}
        <label>
          I am registering as
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} required>
            <option value="customer">Customer</option>
            <option value="shopkeeper">Shopkeeper</option>
            <option value="grocery_store">Grocery store</option>
            <option value="hotel">Hotel</option>
            <option value="restaurant">Restaurant</option>
            <option value="party_venue">Wedding / party venue</option>
            <option value="ngo">NGO</option>
          </select>
        </label>
        <label>
          {needsOrganization ? 'Contact person name' : 'Full name'}
          <input type="text" required minLength="2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" />
        </label>
        {needsOrganization && (
          <>
            <label>
              {form.role === 'ngo' ? 'NGO name' : 'Shop / store name'}
              <input type="text" required value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} placeholder={form.role === 'ngo' ? 'NGO name' : 'Business name'} />
            </label>
            <label>
              Phone number
              <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" />
            </label>
            <label>
              Address
              <input type="text" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, area and city" />
            </label>
          </>
        )}
        <label>
          Email address
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
        </label>
        <label>
          Password
          <input type="password" required minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" />
        </label>
        <button className="button button-full" disabled={status === 'loading'}>
          {status === 'loading' ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  );
}
