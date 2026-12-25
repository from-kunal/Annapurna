import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { CategoryDoughnut, CATEGORY_COLORS, MealsBarChart } from '../components/Charts'
import Navbar from '../components/Navbar'
import { fetchStats } from '../features/stats/statsSlice'
import { fetchLeaderboard } from '../features/leaderboard/leaderboardSlice'
import { CATEGORIES, CATEGORY_MAP } from '../lib/constants'
import { fmtDay, timeAgo, todayInNepal } from '../lib/format'
import { useToast } from '../lib/useToast'

const ACTIVITY_ICON = {
  pickup: '✅',
  claim: '🤝',
  listing: '🆕',
  expired: '⚠️',
  cancelled: '✖️',
}

export default function AdminDashboard() {
  const dispatch = useAppDispatch()
  const toast = useToast()
  const [donorMetric, setDonorMetric] = useState('posted')
  const user = useAppSelector((state) => state.auth.user)
  const { data, status, error } = useAppSelector((state) => state.stats)
  const { data: rankings, status: rankingStatus, error: rankingError } =
    useAppSelector((state) => state.leaderboard)

  useEffect(() => {
    dispatch(fetchStats())
    dispatch(fetchLeaderboard())
  }, [dispatch])

  const loading = status === 'loading' && !data

  const kpis = [
    {
      icon: '🍽️',
      label: 'Meals Saved',
      value: data?.mealsSaved ?? 0,
      note: 'across Dhangadhi',
    },
    {
      icon: '📦',
      label: 'Active Listings',
      value: data?.activeListings ?? 0,
      note: 'live right now',
    },
    {
      icon: '✅',
      label: 'Pickups Completed',
      value: data?.pickupsCompleted ?? 0,
      note: 'all time',
    },
    {
      icon: '🤝',
      label: 'Partner NGOs',
      value: data?.totalNGOs ?? 0,
      note: `${data?.totalDonors ?? 0} donor partners`,
    },
  ]

  const last7Days = data?.last7Days || []
  const byCategory = data?.byCategory || []
  const categoryRows = CATEGORIES.map(({ value }) => ({
    _id: value,
    meals: byCategory.find((row) => row._id === value)?.meals ?? 0,
  }))
  const activity = data?.recentActivity || []

  const categoryTotal = categoryRows.reduce((sum, row) => sum + row.meals, 0)
  const donorRows =
    donorMetric === 'posted'
      ? rankings?.topPosted || []
      : rankings?.topRescued || []
  const maxDonorPortions = donorRows[0]?.portions || 1

  function exportCsv() {
    if (!data) return
    const rows = [
      ['Metric', 'Value'],
      ['Meals saved', data.mealsSaved],
      ['Active listings', data.activeListings],
      ['Pickups completed', data.pickupsCompleted],
      ['Donor partners', data.totalDonors],
      ['NGO partners', data.totalNGOs],
      [],
      ['Category', 'Meals'],
      ...byCategory.map((row) => [CATEGORY_MAP[row._id]?.label || row._id, row.meals]),
      [],
      ['Top posted portions'],
      ['Rank', 'Donor', 'Portions', 'Listings'],
      ...(rankings?.topPosted || []).map((row) => [
        row.rank,
        row.donor?.orgName || row.donor?.name || 'Unknown',
        row.portions,
        row.postings,
      ]),
      [],
      ['Top rescued portions'],
      ['Rank', 'Donor', 'Portions', 'Pickups'],
      ...(rankings?.topRescued || []).map((row) => [
        row.rank,
        row.donor?.orgName || row.donor?.name || 'Unknown',
        row.portions,
        row.pickups,
      ]),
      [],
      ['Date', 'Meals rescued'],
      ...last7Days.map((row) => [row.date, row.meals]),
    ]

    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `annapurna-impact-${todayInNepal()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast('Impact CSV downloaded ⬇️')
  }

  return (
    <div className="min-h-screen">
      <Navbar variant={user ? 'app' : 'public'} />

      <div className="page">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="page-title">
              Impact <span className="saffron-text">Overview</span>
            </h2>
            <p className="page-sub">
              Dhangadhi · Sudurpashchim, Nepal · updated just now
              <span className="live-pill">
                <span className="live-dot" />
                LIVE
              </span>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={exportCsv}
            disabled={!data}
          >
            ⬇ Export CSV
          </button>
        </div>

        {error ? (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#f3c9c3] bg-[#fdeceb] px-4 py-3 text-[12.5px] font-semibold text-[#b03a2e]">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => dispatch(fetchStats())}
            >
              Retry
            </button>
          </div>
        ) : null}

        <div className="my-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="kpi">
              <div className="text-[22px]">{kpi.icon}</div>
              <label>{kpi.label}</label>
              <b>{loading ? '—' : kpi.value}</b>
              <small className="mt-1 block text-[11px] font-bold text-[#1e7a44]">
                {kpi.note}
              </small>
            </div>
          ))}
        </div>

        <div className="mb-4 grid gap-4 md:grid-cols-[1.35fr_1fr]">
          <div className="panel">
            <h4>Meals rescued — last 7 days</h4>
            {last7Days.length === 0 ? (
              <div className="grid h-[180px] place-items-center text-[12.5px] text-muted">
                No pickup history yet.
              </div>
            ) : (
              <MealsBarChart
                labels={last7Days.map((row) => fmtDay(row.date))}
                values={last7Days.map((row) => row.meals)}
              />
            )}
          </div>

          <div className="panel">
            <h4>By category</h4>
            {categoryTotal === 0 ? (
              <div className="grid h-[140px] place-items-center text-[12.5px] text-muted">
                Nothing rescued yet.
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-6">
                <CategoryDoughnut rows={categoryRows} total={categoryTotal} />
                <div className="flex min-w-[140px] flex-1 flex-col gap-2.5 text-[12px]">
                  {categoryRows.map((row) => (
                    <div key={row._id} className="flex items-center gap-2">
                      <i
                        className="h-3 w-3 rounded-[3px]"
                        style={{
                          background:
                            CATEGORY_COLORS[row._id] || '#7A9E7E',
                        }}
                      />
                      <span>{CATEGORY_MAP[row._id]?.label || row._id}</span>
                      <b className="ml-auto text-ink">
                        {categoryTotal
                          ? Math.round((row.meals / categoryTotal) * 100)
                          : 0}
                        %
                      </b>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-[1.6fr_1fr]">
          <div className="panel">
            <h4>🏆 Top donors</h4>
            <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Donor ranking metric">
              <button
                type="button"
                aria-pressed={donorMetric === 'posted'}
                className={`chip ${donorMetric === 'posted' ? 'chip-active' : ''}`}
                onClick={() => setDonorMetric('posted')}
              >
                Portions posted
              </button>
              <button
                type="button"
                aria-pressed={donorMetric === 'rescued'}
                className={`chip ${donorMetric === 'rescued' ? 'chip-active' : ''}`}
                onClick={() => setDonorMetric('rescued')}
              >
                Portions rescued
              </button>
            </div>
            {rankingError ? (
              <div className="flex items-center justify-between gap-2 py-4 text-[12px] text-[#b03a2e]">
                <span>{rankingError}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => dispatch(fetchLeaderboard())}
                >
                  Retry
                </button>
              </div>
            ) : rankingStatus === 'loading' && !rankings ? (
              <div className="skeleton h-32" />
            ) : donorRows.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">
                No qualifying donations yet.
              </p>
            ) : (
              <div>
                {donorRows.slice(0, 5).map((row) => (
                  <div className="donor-table-row" key={row.donor._id}>
                    <span className="donor-rank-index">{row.rank}</span>
                    <span className="min-w-[90px] flex-1 truncate">
                      {row.donor.orgName || row.donor.name}
                    </span>
                    <div className="donor-rank-progress">
                      <i
                        style={{
                          width: `${Math.round(
                            (row.portions / maxDonorPortions) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="donor-rank-total">
                      {row.portions.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <h4>Recent activity</h4>
            {activity.length === 0 ? (
              <div className="py-6 text-center text-[12.5px] text-muted">
                Nothing has happened yet.
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-[12px]">
                {activity.map((item) => (
                  <div key={item.id} className="flex items-start gap-2.5">
                    <span aria-hidden>{ACTIVITY_ICON[item.type] || '•'}</span>
                    <div>
                      <div className="leading-snug">{item.message}</div>
                      <time className="block text-[10.5px] text-muted">
                        {timeAgo(item.at)}
                      </time>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
