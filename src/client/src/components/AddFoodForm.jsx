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
  const canSellProducts =
    user?.role === 'supermarket' &&
    (user.organizationVerified || user.isVerifiedOrganization)

  const [form, setForm] = useState(() => ({
    title: '',
    description: '',
    category: 'cooked',
    quantity: '',
    unit: user?.role === 'supermarket' ? 'packs' : 'meals',
    pickupAddress: '',
    city: profileCity,
    pickupFrom: toTime(Date.now() + 60 * 60_000),
    pickupUntil: toTime(Date.now() + 120 * 60_000),
    mode: 'donation',
    mrp: '',
    salePrice: '',
    expiry: '',
  }))

  function update(field) {
    return (event) => {
      const value = event.target.value
      const next = {
        ...form,
        [field]: value,
        ...(field === 'mode' && value === 'sale'
          ? {
              ...(form.category === 'cooked' ? { category: 'packaged' } : {}),
              ...(form.unit === 'meals' ? { unit: 'packs' } : {}),
            }
          : {}),
      }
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
      mode: form.mode,
      mrp: form.mode === 'sale' ? Number(form.mrp) : null,
      salePrice: form.mode === 'sale' ? Number(form.salePrice) : null,
      expiry: form.expiry ? new Date(`${form.expiry}T23:59:00`).toISOString() : null,
      remainingQuantity: Number(form.quantity),
      productCategory: form.mode === 'sale' ? 'products' : null,
    }

    try {
      const created = await dispatch(createListing(payload)).unwrap()
      if (form.mode === 'sale') {
        toast('Discounted product posted for local shoppers.')
      } else {
        const notification = created.notification
        if (notification?.status === 'sent') {
          toast(`Donation posted; email alert sent to ${notification.sentCount} nearby NGOs.`)
        } else if (notification?.status === 'partial') {
          toast(
            `Donation posted; email alert reached ${notification.sentCount} of ${notification.recipientCount} nearby NGOs.`,
            'error',
          )
        } else if (notification?.status === 'failed') {
          toast('Donation posted, but NGO email alerts could not be sent. Check the mail setup.', 'error')
        } else if (notification?.status === 'no_recipients') {
          toast(`Donation posted, but no email-verified NGOs are listed in ${payload.city}.`, 'error')
        } else if (notification?.status === 'mocked') {
          toast(
            notification.recipientCount
              ? `Demo mode: ${notification.recipientCount} nearby NGOs would be emailed. No email was sent.`
              : 'Demo mode: no email-verified NGOs are listed in this city.',
          )
        } else {
          toast('Listing posted! It is live on the NGO feed 🟢')
        }
      }
      setForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        quantity: '',
        pickupAddress: '',
        mrp: '',
        salePrice: '',
        expiry: '',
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
        {user?.role === 'supermarket' ? 'Post supermarket product' : 'Post surplus food'}
      </h3>
      <p className={compact ? 'mb-4 text-xs text-muted' : 'mb-5 text-xs text-muted'}>
        {user?.role === 'supermarket'
          ? canSellProducts
            ? `Donate surplus products or offer eligible groceries at half-price or less.${form.mode === 'donation' ? ' Donations alert email-verified NGOs in this city.' : ''}`
            : 'You can donate surplus products now. Product sales require supermarket verification.'
          : 'Goes live on the NGO feed and emails email-verified NGOs in this city.'}
        {compact ? ` Posting from 📍 ${profileCity}.` : ''}
      </p>

      {error ? (
        <div className="mb-4 rounded-[10px] border border-[#f3c9c3] bg-[#fdeceb] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#b03a2e]">
          {error}
        </div>
      ) : null}

      <div className="mb-3.5">
        <label className="field-label" htmlFor={`${variant}-title`}>
          {user?.role === 'supermarket' ? 'Product / item *' : 'Food / item *'}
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

      {user?.role === 'supermarket' && canSellProducts ? (
        <div className="mb-4">
          <label className="field-label" htmlFor={`${variant}-mode`}>
            Listing mode *
          </label>
          <select
            id={`${variant}-mode`}
            className="field-input"
            value={form.mode}
            onChange={update('mode')}
          >
            <option value="donation">Donation</option>
            <option value="sale">For sale</option>
          </select>
        </div>
      ) : null}

      {form.mode === 'sale' ? (
        <>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="field-label" htmlFor={`${variant}-mrp`}>
              MRP *
            </label>
            <input
              id={`${variant}-mrp`}
              type="number"
              min="1"
              required
              className="field-input"
              placeholder="200"
              value={form.mrp}
              onChange={update('mrp')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor={`${variant}-salePrice`}>
              Sale price *
            </label>
            <input
              id={`${variant}-salePrice`}
              type="number"
              min="0"
              max={form.mrp ? Number(form.mrp) / 2 : undefined}
              required
              className="field-input"
              placeholder="100"
              value={form.salePrice}
              onChange={update('salePrice')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor={`${variant}-expiry`}>
              Expiry *
            </label>
            <input
              id={`${variant}-expiry`}
              type="date"
              required
              className="field-input"
              value={form.expiry}
              onChange={update('expiry')}
            />
          </div>
        </div>
        {Number(form.mrp) > 0 && Number(form.salePrice) >= 0 ? (
          <div className="mb-4 rounded-[10px] bg-saffron-lt px-3 py-2 text-[12px] font-bold text-saffron-dk">
            {Number(form.salePrice) === Number(form.mrp) / 2
              ? 'Great value: this product is 50% of MRP.'
              : `${Math.max(0, Math.round((1 - Number(form.salePrice) / Number(form.mrp)) * 100))}% below MRP`}
          </div>
        ) : null}
        </>
      ) : (
        <div className="mb-4">
          <label className="field-label" htmlFor={`${variant}-expiry`}>
            Expiry / best before
          </label>
          <input
            id={`${variant}-expiry`}
            type="date"
            className="field-input"
            value={form.expiry}
            onChange={update('expiry')}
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
            {CATEGORIES.filter(
              (item) => form.mode === 'sale' ? item.value !== 'cooked' : true,
            ).map((item) => (
              <option key={item.value} value={item.value}>
                {item.emoji} {item.label}
              </option>
            ))}
          </select>
        </div>

        {compact ? (
          <div className="flex-1">
            <label className="field-label" htmlFor={`${variant}-quantity`}>
              {user?.role === 'supermarket' ? 'Available quantity *' : 'Serves / Qty *'}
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
                {UNITS.filter((unit) => form.mode !== 'sale' || unit !== 'meals').map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {compact ? (
        <div className="mb-3.5">
          <label className="field-label" htmlFor={`${variant}-unit`}>
            Unit *
          </label>
          <select
            id={`${variant}-unit`}
            className="field-input"
            value={form.unit}
            onChange={update('unit')}
          >
            {UNITS.filter((unit) => form.mode !== 'sale' || unit !== 'meals').map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      ) : null}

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
          Pick a unit that matches the listed stock; discounted products cannot
          use <b>meals</b> as their unit.
        </p>
      ) : null}
    </form>
  )
}
