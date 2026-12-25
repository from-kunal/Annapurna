import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import AuthLayout from '../components/AuthLayout'
import { register } from '../features/auth/authSlice'
import { CITIES } from '../lib/constants'

/**
 * Five audiences map to four account roles.
 *
 * `kitchen` and `event` both register as `role: 'donor'` — the contract has no
 * "individual" role, and a wedding host is a donor who posts once. Their
 * `orgName` carries whatever the NGO should see ("Sharma Wedding").
 */
const AUDIENCES = [
  {
    value: 'kitchen',
    role: 'donor',
    emoji: '🍽️',
    label: 'I run a kitchen',
    hint: 'Restaurant, hotel, canteen, bakery',
  },
  {
    value: 'event',
    role: 'donor',
    emoji: '🎉',
    label: "I'm hosting an event",
    hint: 'Wedding, party, bhag — surplus once',
  },
  {
    value: 'ngo',
    role: 'ngo',
    emoji: '🤝',
    label: 'I collect & distribute',
    hint: 'NGO, food bank, shelter, community group',
  },
  {
    value: 'customer',
    role: 'customer',
    emoji: '🛒',
    label: 'I am shopping',
    hint: 'Buy surplus groceries at a lower price',
  },
  {
    value: 'supermarket',
    role: 'supermarket',
    emoji: '🏪',
    label: 'I run a supermarket',
    hint: 'Donate or sell surplus grocery products',
  },
]

const ORG_FIELD = {
  kitchen: {
    label: 'Business name *',
    placeholder: 'Hotel Devotee',
    hint: null,
  },
  event: {
    label: 'Event or family name',
    placeholder: 'Sharma Wedding, Dhangadhi',
    hint: 'Leave it blank and we’ll use your name.',
  },
  ngo: {
    label: 'Organisation name *',
    placeholder: 'Sahara Sewa Samaj',
    hint: null,
  },
  customer: {
    label: 'Display name',
    placeholder: 'Sita Sharma',
    hint: null,
  },
  supermarket: {
    label: 'Supermarket name *',
    placeholder: 'FreshMart Dhangadhi',
    hint: null,
  },
}

export default function Register() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { status, error } = useAppSelector((state) => state.auth)

  const roleParam = searchParams.get('role')
  const [audience, setAudience] = useState(
    roleParam === 'ngo'
      ? 'ngo'
      : roleParam === 'customer'
        ? 'customer'
        : roleParam === 'supermarket'
          ? 'supermarket'
          : 'kitchen',
  )
  const [form, setForm] = useState({
    name: '',
    orgName: '',
    email: '',
    password: '',
    city: 'Dhangadhi',
    phone: '',
  })

  useEffect(() => {
    if (roleParam === 'ngo') setAudience('ngo')
    if (roleParam === 'donor') setAudience('kitchen')
    if (roleParam === 'customer') setAudience('customer')
    if (roleParam === 'supermarket') setAudience('supermarket')
  }, [roleParam])

  const busy = status === 'loading'
  const role =
    audience === 'ngo'
      ? 'ngo'
      : audience === 'customer'
        ? 'customer'
        : audience === 'supermarket'
          ? 'supermarket'
          : 'donor'
  const org = ORG_FIELD[audience]
  const oneOff = audience === 'event'

  function update(field) {
    return (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      role,
      city: form.city,
      phone: form.phone.trim(),
      organizationType:
        audience === 'supermarket'
          ? 'supermarket'
          : audience === 'kitchen'
            ? 'restaurant'
            : audience === 'event'
              ? 'other'
              : audience === 'ngo'
                ? 'ngo'
                : 'individual',
      // Empty is fine: the API defaults orgName to `name` for one-off hosts.
      orgName: form.orgName.trim(),
    }

    try {
      const result = await dispatch(register(payload)).unwrap()
      navigate('/verify-email', {
        replace: true,
        state: {
          email: result.email || payload.email,
          demoVerificationCode: result.demoVerificationCode,
        },
      })
    } catch (message) {
      if (String(message).toLowerCase().includes('account created')) {
        navigate('/verify-email', { replace: true, state: { email: payload.email } })
      }
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-[28px]">Join Annapurna</h1>
      <p className="mt-1 mb-5 text-[13px] text-muted">
        For kitchens with daily surplus — and for the one-off: a wedding, a
        party, a family feast. Same account, no commitment.
      </p>

      {error ? (
        <div className="mb-4 rounded-[10px] border border-[#f3c9c3] bg-[#fdeceb] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#b03a2e]">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-2">
          {AUDIENCES.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setAudience(option.value)}
              className={`flex items-center justify-between rounded-xl border-[1.5px] px-4 py-3 text-left transition-colors ${
                audience === option.value
                  ? 'border-forest bg-[#eef4f0]'
                  : 'border-line bg-white hover:border-forest-3'
              }`}
            >
              <span className="flex items-center gap-3">
                <span aria-hidden className="text-[19px]">
                  {option.emoji}
                </span>
                <span>
                  <span className="block text-[13.5px] font-bold text-ink">
                    {option.label}
                  </span>
                  <span className="block text-[11.5px] text-muted">{option.hint}</span>
                </span>
              </span>
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 text-[11px] ${
                  audience === option.value
                    ? 'border-forest bg-forest text-white'
                    : 'border-line text-transparent'
                }`}
              >
                ✓
              </span>
            </button>
          ))}
        </div>

        {oneOff ? (
          <p className="rounded-[10px] bg-saffron-lt px-3.5 py-2.5 text-[11.5px] leading-relaxed font-semibold text-[#92600a]">
            One-off is fine. No subscription, no minimum — post the surplus once
            and a verified NGO nearby can claim it within your pickup window.
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="name">
              Your name *
            </label>
            <input
              id="name"
              required
              className="field-input"
              placeholder="Bikash Joshi"
              value={form.name}
              onChange={update('name')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="orgName">
              {org.label}
            </label>
            <input
              id="orgName"
              required={!oneOff}
              className="field-input"
              placeholder={org.placeholder}
              value={form.orgName}
              onChange={update('orgName')}
            />
            {org.hint ? (
              <p className="mt-1 text-[10.5px] text-muted">{org.hint}</p>
            ) : null}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="email">
            Email *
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
            Password * <span className="normal-case">(min 6 characters)</span>
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            className="field-input"
            placeholder="••••••••"
            value={form.password}
            onChange={update('password')}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="city">
              City *
            </label>
            <select
              id="city"
              required
              className="field-input"
              value={form.city}
              onChange={update('city')}
            >
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="phone">
              Phone <span className="normal-case">(so we can arrange pickup)</span>
            </label>
            <input
              id="phone"
              className="field-input"
              placeholder="+977-98XXXXXXXX"
              value={form.phone}
              onChange={update('phone')}
            />
          </div>
        </div>

        <button type="submit" className="btn btn-forest btn-block" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account → verify email'}
        </button>
      </form>

      <p className="mt-5 text-center text-[12.5px] text-muted">
        Already have an account?{' '}
        <Link className="font-semibold text-forest underline" to="/login">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
