import { useState } from 'react'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { createListing } from '../features/listings/listingsSlice'
import { CATEGORIES, CITIES, UNITS } from '../lib/constants'
import { nepalDateTime, todayInNepal, TZ } from '../lib/format'
import { useToast } from '../lib/useToast'

const toTime = (date) =>
  new Date(date).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: TZ,
  })

/**
 * The post-surplus-food form.
 *
 * variant="full"    → /add-food page (description + city, live card preview)
 * variant="compact" → sticky card beside My Listings, exactly like the design
 *                     mockup. City comes from the donor's profile.
 */
export default function AddFoodForm({ variant = 'full', onPosted, onChange }) {
  const dispatch = useAppDispatch()
  const toast = useToast()
  const { user } = useAppSelector((state) => state.auth)
  const { actionStatus, error } = useAppSelector((state) => state.listings)
  const busy = actionStatus === 'loading'
  const compact = variant === 'compact'
  const profileCity = user?.city || CITIES[0]

  const [form, setForm] = useState(() => ({
    title: '',
    description: '',
    category: 'cooked',
    quantity: '',
    unit: 'meals',
    pickupAddress: '',
    city: profileCity,
    pickupFrom: toTime(Date.now() + 60 * 60_000),
    pickupUntil: toTime(Date.now() + 120 * 60_000),
  }))

  function update(field) {
    return (event) => {
      const value = event.target.value
      const next = { ...form, [field]: value }
      setForm(next)
      onChange?.(next)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const dateStr = todayInNepal()
    const from = nepalDateTime(dateStr, form.pickupFrom)
    let until = nepalDateTime(dateStr, form.pickupUntil)
    if (Number.isNaN(from.getTime()) || Number.isNaN(until.getTime())) {
      toast('Pick a valid pickup window.', 'error')
      return
    }
    // A window like 23:00 → 01:00 belongs to the next day.
    if (until <= from) until = new Date(until.getTime() + 86_400_000)

    const payload = {
      title: form.title.trim(),
      description: compact ? '' : form.description.trim(),
      category: form.category,
      quantity: Number(form.quantity),
      unit: form.unit,
      pickupAddress: form.pickupAddress.trim(),
      city: compact ? profileCity : form.city,
      pickupFrom: from.toISOString(),
      pickupUntil: until.toISOString(),
    }

    try {
      await dispatch(createListing(payload)).unwrap()
      toast('Listing posted! It is live on the NGO feed 🟢')
      setForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        quantity: '',
        pickupAddress: '',
      }))
      onPosted?.(payload)
    } catch {
      /* error is in the store */
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={
        compact
          ? 'rounded-[18px] border border-line bg-white p-[22px] lg:sticky lg:top-[70px]'
          : 'rounded-[18px] border border-line bg-white p-5 md:p-6'
      }
    >
      <h3
        className={
          compact
            ? 'font-display text-xl font-semibold text-forest'
            : 'font-display text-[22px] font-semibold text-forest'
        }
      >
        Post surplus food
      </h3>
      <p className={compact ? 'mb-4 text-xs text-muted' : 'mb-5 text-xs text-muted'}>
        Goes live on the NGO feed instantly.
        {compact ? ` Posting from 📍 ${profileCity}.` : ''}
      </p>

      {error ? (
        <div className="mb-4 rounded-[10px] border border-[#f3c9c3] bg-[#fdeceb] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#b03a2e]">
          {error}
        </div>
      ) : null}

      <div className="mb-3.5">
        <label className="field-label" htmlFor={`${variant}-title`}>
          Dish / Item *
        </label>
        <input
          id={`${variant}-title`}
          required
          className="field-input"
          placeholder="e.g. 30 Dal Bhat Tarkari Sets"
          value={form.title}
          onChange={update('title')}
        />
      </div>

      {compact ? null : (
        <div className="mb-4">
          <label className="field-label" htmlFor={`${variant}-description`}>
            Description
          </label>
          <textarea
            id={`${variant}-description`}
            rows={3}
            className="field-input resize-none"
            placeholder="What is it, how was it stored, anything the NGO should know."
            value={form.description}
            onChange={update('description')}
          />
        </div>
      )}

      <div className={compact ? 'mb-3.5 flex gap-2.5' : 'mb-4 grid gap-3 sm:grid-cols-2'}>
        <div className={compact ? 'flex-1' : undefined}>
          <label className="field-label" htmlFor={`${variant}-category`}>
            Category *
          </label>
          <select
            id={`${variant}-category`}
            className="field-input"
            value={form.category}
            onChange={update('category')}
          >
            {CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.emoji} {item.label}
              </option>
            ))}
          </select>
        </div>

        {compact ? (
          <div className="flex-1">
            <label className="field-label" htmlFor={`${variant}-quantity`}>
              Serves / Qty *
            </label>
            <input
              id={`${variant}-quantity`}
              type="number"
              min="1"
              step="any"
              required
              className="field-input"
              placeholder="30"
              value={form.quantity}
              onChange={update('quantity')}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="field-label" htmlFor={`${variant}-quantity`}>
                Quantity *
              </label>
              <input
                id={`${variant}-quantity`}
                type="number"
                min="1"
                step="any"
                required
                className="field-input"
                placeholder="30"
                value={form.quantity}
                onChange={update('quantity')}
              />
            </div>
            <div>
              <label className="field-label" htmlFor={`${variant}-unit`}>
                Unit
              </label>
              <select
                id={`${variant}-unit`}
                className="field-input"
                value={form.unit}
                onChange={update('unit')}
              >
                {UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div className={compact ? 'mb-3.5 flex gap-2.5' : 'mb-4 grid gap-3 sm:grid-cols-2'}>
        <div className="flex-1">
          <label className="field-label" htmlFor={`${variant}-pickupFrom`}>
            Pickup from *
          </label>
          <input
            id={`${variant}-pickupFrom`}
            type="time"
            required
            className="field-input"
            value={form.pickupFrom}
            onChange={update('pickupFrom')}
          />
        </div>
        <div className="flex-1">
          <label className="field-label" htmlFor={`${variant}-pickupUntil`}>
            Pickup until *
          </label>
          <input
            id={`${variant}-pickupUntil`}
            type="time"
            required
            className="field-input"
            value={form.pickupUntil}
            onChange={update('pickupUntil')}
          />
        </div>
      </div>

      <div className="mb-3.5">
        <label className="field-label" htmlFor={`${variant}-pickupAddress`}>
          Pickup address *
        </label>
        <input
          id={`${variant}-pickupAddress`}
          required
          className="field-input"
          placeholder="Hospital Road, Dhangadhi-4"
          value={form.pickupAddress}
          onChange={update('pickupAddress')}
        />
      </div>

      {compact ? null : (
        <div className="mb-4">
          <label className="field-label" htmlFor={`${variant}-city`}>
            City *
          </label>
          <select
            id={`${variant}-city`}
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
      )}

      <button
        type="submit"
        className={`btn btn-forest btn-block ${compact ? 'mt-1' : 'mt-1'}`}
        disabled={busy}
      >
        {busy ? 'Posting…' : 'Post listing → live now'}
      </button>

      {compact ? (
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          Only the fields the backend stores. Unit defaults to <b>meals</b> — use
          the full form for kg, packs or litres.
        </p>
      ) : null}
    </form>
  )
}
