import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { resendVerification, verifyEmail } from '../features/auth/authSlice'
import { ROLE_HOME } from '../lib/constants'

export default function VerifyEmail() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { status, error } = useAppSelector((state) => state.auth)
  const [email, setEmail] = useState(
    location.state?.email || searchParams.get('email') || '',
  )
  const [code, setCode] = useState('')
  const [demoCode, setDemoCode] = useState(
    location.state?.demoVerificationCode || '',
  )
  const [message, setMessage] = useState('')
  const busy = status === 'loading'

  async function handleVerify(event) {
    event.preventDefault()
    try {
      const session = await dispatch(verifyEmail({ email: email.trim(), code })).unwrap()
      navigate(ROLE_HOME[session.user.role] || '/', { replace: true })
    } catch {
      // The rejected thunk surfaces the API message above the form.
    }
  }

  async function handleResend() {
    setMessage('')
    try {
      const result = await dispatch(resendVerification(email.trim())).unwrap()
      if (result.demoVerificationCode) setDemoCode(result.demoVerificationCode)
      setMessage(
        result.demoVerificationCode
          ? 'A new demo code is ready below.'
          : result.message || 'If that account needs verification, a code has been sent.',
      )
    } catch {
      // The rejected thunk surfaces the API message above the form.
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-[28px]">Verify your email</h1>
      <p className="mt-1 mb-6 text-[13px] text-muted">
        Enter the six-digit code we sent you. The code expires after 15 minutes.
      </p>

      {error ? (
        <div className="mb-4 rounded-[10px] border border-[#f3c9c3] bg-[#fdeceb] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#b03a2e]">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="mb-4 rounded-[10px] border border-[#d6eadc] bg-[#edf6ef] px-3.5 py-2.5 text-[12.5px] font-semibold text-forest">
          {message}
        </div>
      ) : null}
      {demoCode ? (
        <div className="mb-4 rounded-[10px] border border-line bg-cream px-3.5 py-2.5 text-[12.5px]">
          Demo verification code: <b className="tracking-[0.12em]">{demoCode}</b>
        </div>
      ) : null}

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label className="field-label" htmlFor="verify-email">
            Email
          </label>
          <input
            id="verify-email"
            type="email"
            autoComplete="email"
            required
            className="field-input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="verification-code">
            Six-digit code
          </label>
          <input
            id="verification-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            className="field-input text-center text-lg tracking-[0.35em]"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </div>
        <button type="submit" className="btn btn-forest btn-block" disabled={busy}>
          {busy ? 'Verifying…' : 'Verify email →'}
        </button>
      </form>

      <button
        type="button"
        className="mt-4 w-full text-center text-[12.5px] font-semibold text-forest underline disabled:opacity-60"
        onClick={handleResend}
        disabled={busy || !email.trim()}
      >
        Resend code
      </button>

      <p className="mt-5 text-center text-[12.5px] text-muted">
        Already verified?{' '}
        <Link className="font-semibold text-forest underline" to="/login">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
