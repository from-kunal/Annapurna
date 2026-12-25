import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import AddFoodForm from '../components/AddFoodForm'
import ListingCard from '../components/ListingCard'
import Navbar from '../components/Navbar'
import { clearListingsError } from '../features/listings/listingsSlice'
import { CITIES } from '../lib/constants'
import { nepalDateTime, todayInNepal, TZ } from '../lib/format'

const toTime = (date) =>
  new Date(date).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: TZ,
  })

export default function AddListing() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { user } = useAppSelector((state) => state.auth)

  // Mirrors the form so the NGO card can update as you type.
  const [draft, setDraft] = useState(() => ({
    title: '',
    description: '',
    category: 'cooked',
    quantity: '',
    unit: 'meals',
    pickupAddress: '',
    city: user?.city || CITIES[0],
    pickupFrom: toTime(Date.now() + 60 * 60_000),
    pickupUntil: toTime(Date.now() + 120 * 60_000),
    mode: 'donation',
    mrp: '',
    salePrice: '',
    expiry: '',
  }))

  useEffect(() => {
    dispatch(clearListingsError())
  }, [dispatch])

  const previewFrom = nepalDateTime(todayInNepal(), draft.pickupFrom)
  let previewUntil = nepalDateTime(todayInNepal(), draft.pickupUntil)
  if (
    !Number.isNaN(previewFrom.getTime()) &&
    !Number.isNaN(previewUntil.getTime()) &&
    previewUntil <= previewFrom
  ) {
    previewUntil = new Date(previewUntil.getTime() + 86_400_000)
  }

  const preview = {
    _id: 'preview',
    title: draft.title || 'Your surplus food',
    category: draft.category,
    quantity: Number(draft.quantity) || 0,
    unit: draft.unit,
    pickupAddress: draft.pickupAddress || 'Your pickup address',
    city: draft.city,
    pickupFrom: Number.isNaN(previewFrom.getTime())
      ? new Date().toISOString()
      : previewFrom.toISOString(),
    pickupUntil: Number.isNaN(previewUntil.getTime())
      ? new Date(Date.now() + 3_600_000).toISOString()
      : previewUntil.toISOString(),
    donor: { orgName: user?.orgName || user?.name || 'Your business' },
    mode: draft.mode,
    mrp: draft.mrp ? Number(draft.mrp) : null,
    salePrice: draft.salePrice ? Number(draft.salePrice) : null,
    expiry: draft.expiry || null,
    remainingQuantity: Number(draft.quantity) || 0,
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <div className="page">
        <h2 className="page-title">
          {user?.role === 'supermarket'
            ? <>Post <span className="saffron-text">surplus product</span></>
            : <>Post <span className="saffron-text">surplus food</span></>}
        </h2>
        <p className="page-sub mb-5">
          Goes live on the NGO feed instantly. One-off surplus — a wedding, a
          party, a big family meal — is just as welcome as a daily kitchen.
        </p>

        <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_.85fr]">
          <AddFoodForm
            variant="full"
            onChange={setDraft}
            onPosted={() =>
              navigate(user?.role === 'supermarket' ? '/supermarket/listings' : '/my-listings')
            }
          />

          <div className="lg:sticky lg:top-20">
            <div className="mb-2 text-[10.5px] font-extrabold tracking-[0.12em] text-muted uppercase">
              NGO preview
            </div>
            <ListingCard listing={preview} onClaim={() => {}} busy={false} />
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              This is exactly how the card renders in the live feed. Times are
              shown in Nepal Standard Time (NPT).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
