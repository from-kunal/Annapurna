import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import AuthLayout from '../components/AuthLayout'
import { login } from '../features/auth/authSlice'
import { ROLE_HOME } from '../lib/constants'

const DEMO_ACCOUNTS = [
  { role: 'NGO', email: 'sahara@annapurna.np' },
  { role: 'Donor', email: 'hotel@annapurna.np' },
  { role: 'Customer', email: 'customer@annapurna.np' },
  { role: 'Supermarket', email: 'freshmart@annapurna.np' },
  { role: 'Admin', email: 'admin@annapurna.np' },
]

export default function Login() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { status, error } = useAppSelector((state) => state.auth)

  const [form, setForm] = useState({ email: '', password: '' })
  const busy = status === 'loading'

  function update(field) {
    return (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    try {
      const session = await dispatch(login(form)).unwrap()
      const destination =
        location.state?.from || ROLE_HOME[session.user.role] || '/'
      navigate(destination, { replace: true })
    } catch {
      /* the rejected thunk already stored the message */
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-[28px]">Welcome back</h1>
      <p className="mt-1 mb-6 text-[13px] text-muted">
        Log in to post surplus food or claim a pickup near you.
      </p>

      {error ? (
        <div className="mb-4 rounded-[10px] border border-[#f3c9c3] bg-[#fdeceb] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#b03a2e]">
          {error}
          {error.toLowerCase().includes('verify your email') ? (
            <Link
              className="ml-1 underline"
              to={`/verify-email?email=${encodeURIComponent(form.email.trim())}`}
            >
              Verify email
            </Link>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="field-label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="field-input"
            placeholder="you@example.com"
            value={form.email}
            onChange={update('email')}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            className="field-input"
            placeholder="••••••••"
            value={form.password}
            onChange={update('password')}
          />
        </div>

        <button type="submit" className="btn btn-forest btn-block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in →'}
        </button>
      </form>

      <p className="mt-5 text-center text-[12.5px] text-muted">
        New here?{' '}
        <Link className="font-semibold text-forest underline" to="/register">
          Create an account
        </Link>
      </p>

      <div className="mt-7 rounded-xl border border-line bg-cream p-3.5">
        <div className="mb-2 text-[10px] font-extrabold tracking-[0.12em] text-muted uppercase">
          Demo accounts · password123
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              className="chip"
              onClick={() =>
                setForm({ email: account.email, password: 'password123' })
              }
            >
              {account.role}
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  )
}
