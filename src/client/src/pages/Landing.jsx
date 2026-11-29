import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { LANDING_IMPACT } from '../lib/constants'

const STEPS = [
  {
    emoji: '🍽️',
    title: 'Donor posts',
    body: 'A hotel, restaurant or canteen — or a wedding host with one-off surplus — adds quantity, category and a pickup window. Takes 30 seconds.',
  },
  {
    emoji: '🤝',
    title: 'NGO claims',
    body: 'Verified NGOs in Dhangadhi see the live feed, filter by category, and claim with one tap. No calls, no haggling.',
  },
  {
    emoji: '🚐',
    title: 'Pickup & serve',
    body: 'The NGO collects within the window. The donor confirms. The meal count lands on the public impact dashboard.',
  },
]

export default function Landing() {
  return (
    <div className="min-h-screen">
      <Navbar variant="public" landingLinks />

      {/* ── Hero ── */}
      <header className="mx-auto grid max-w-[1180px] items-center gap-10 px-5 pt-12 pb-10 md:grid-cols-[1.05fr_.95fr] md:px-10 md:pt-[52px]">
        <div>
          <span className="mb-[22px] inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-[7px] text-xs font-semibold text-forest-2">
            🇳🇵 Dhangadhi&apos;s zero-hunger bridge
          </span>
          <h1 className="font-display text-[38px] leading-[1.06] font-semibold text-forest sm:text-[48px] md:text-[54px]">
            Good food deserves a
            <br />
            <em className="text-saffron-dk italic">second life.</em>
          </h1>
          <p className="mt-5 mb-6 max-w-[470px] text-[16px] leading-[1.55] text-[#4a4a40] md:mb-[26px] md:text-[17px]">
            Annapurna connects hotels, restaurants and canteens across Dhangadhi
            — and one-off hosts with wedding or party surplus — to verified NGOs
            nearby. So meals reach people, not landfills.
          </p>
          <div className="mb-3 flex flex-wrap gap-3">
            <Link className="btn btn-saffron" to="/register?role=donor">
              I have surplus food → Post it
            </Link>
            <Link className="btn btn-forest" to="/register?role=ngo">
              I&apos;m an NGO → Browse Feed
            </Link>
          </div>
          <p className="mb-6 text-[11.5px] font-semibold text-saffron-dk">
            🎉 Hosting a wedding or a party? Post the surplus once — free, no
            subscription, no minimum.
          </p>
          <div className="flex items-center gap-3 text-[12.5px] text-muted">
            <div className="flex">
              {[
                ['HD', '#B8573F'],
                ['SS', '#22714A'],
                ['FB', '#D9B23C'],
                ['AB', '#2C4E8A'],
              ].map(([label, color]) => (
                <span
                  key={label}
                  className="-ml-2 grid h-8 w-8 place-items-center rounded-full border-2 border-cream text-[11px] font-extrabold text-white first:ml-0"
                  style={{ background: color }}
                >
                  {label}
                </span>
              ))}
            </div>
            <div>
              <b className="text-ink">86 kitchens and hosts</b> and{' '}
              <b className="text-ink">12 NGOs</b> already rescuing food daily
            </div>
          </div>
        </div>

        {/* hero visual */}
        <div className="relative hidden h-[470px] md:block">
          <div
            className="absolute inset-y-0 right-[10px] left-[60px] rounded-[190px_190px_26px_26px]"
            style={{ background: 'linear-gradient(165deg,#123F2B 0%,#1C5A3C 100%)' }}
          />
          <div className="absolute top-[70px] left-[10px] w-[270px] rounded-[18px] bg-white px-[18px] py-5 text-center shadow-[0_28px_56px_rgba(8,26,16,.4)]">
            <div className="text-[80px] leading-none">🍲</div>
            <div className="mt-1.5 font-display text-[19px] font-semibold text-forest">
              30 Dal Bhat Tarkari Sets
            </div>
            <div className="mt-1 mb-3 text-[11.5px] text-muted">
              Hotel Devotee · Dhangadhi
            </div>
            <div className="mb-3 flex gap-2">
              <div className="flex-1 rounded-[10px] bg-cream px-1 py-2 text-[11.5px] font-bold text-ink">
                Serves 30
                <small className="mt-0.5 block text-[9px] font-semibold tracking-[0.1em] text-muted">
                  Quantity
                </small>
              </div>
              <div className="flex-1 rounded-[10px] bg-cream px-1 py-2 text-[11.5px] font-bold text-ink">
                8–9 PM
                <small className="mt-0.5 block text-[9px] font-semibold tracking-[0.1em] text-muted">
                  Pickup
                </small>
              </div>
            </div>
            <div className="rounded-xl bg-saffron py-3 text-sm font-extrabold text-[#2a1503]">
              Claim this →
            </div>
          </div>

          <div className="absolute top-[60px] -right-3 rounded-[14px] bg-white px-[15px] py-[11px] shadow-[0_14px_30px_rgba(8,26,16,.3)]">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-ink">
              <span className="live-dot" /> 12 live listings
            </div>
            <span className="mt-0.5 block text-[10.5px] text-muted">
              near you right now
            </span>
          </div>

          <div className="absolute bottom-[70px] -left-[30px] rounded-[14px] bg-white px-[15px] py-[11px] shadow-[0_14px_30px_rgba(8,26,16,.3)]">
            <div className="text-[12.5px] font-bold text-ink">✅ Pickup completed</div>
            <span className="mt-0.5 block text-[10.5px] text-muted">
              Sahara Sewa Samaj · 42 meals · 9:12 PM
            </span>
          </div>
        </div>
      </header>

      {/* ── Impact strip ── */}
      <div
        id="impact"
        className="grid grid-cols-2 border-y border-line bg-white md:grid-cols-4"
      >
        {LANDING_IMPACT.map((item) => (
          <div key={item.label} className="px-4 py-[18px] text-center">
            <b className="block font-display text-[26px] font-semibold text-forest">
              {item.value}
            </b>
            <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {item.label}
            </span>
          </div>
        ))}
      </div>

      <div className="bg-white px-5 pb-5 text-center">
        <Link
          to="/leaderboard"
          className="text-[12.5px] font-bold text-forest underline decoration-saffron underline-offset-4"
        >
          See the kitchens and event hosts leading the rankings →
        </Link>
      </div>

      {/* ── How it works ── */}
      <section id="how" className="scroll-mt-20 bg-forest px-5 py-14 text-center md:px-10">
        <div className="text-[11px] font-extrabold tracking-[0.22em] text-saffron">
          HOW ANNAPURNA WORKS
        </div>
        <h2 className="mt-2.5 mb-9 font-display text-[30px] font-semibold text-[#F5E9C8] md:text-[36px]">
          From surplus to served in <em className="text-saffron italic">three steps</em>
        </h2>
        <div className="mx-auto grid max-w-[1050px] items-center gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          {STEPS.map((step, index) => (
            <div key={step.title} className="contents">
              <div className="rounded-[20px] border border-[rgba(245,233,200,.18)] bg-white/[.06] px-[22px] py-7">
                <div className="mx-auto mb-3 grid h-[34px] w-[34px] place-items-center rounded-full bg-saffron font-extrabold text-[#2a1503]">
                  {index + 1}
                </div>
                <div className="text-[42px] leading-none">{step.emoji}</div>
                <h3 className="mt-3 mb-1.5 text-[17px] text-[#F5E9C8]">{step.title}</h3>
                <p className="text-[12.5px] leading-relaxed text-[#B9CDBC]">{step.body}</p>
              </div>
              {index < STEPS.length - 1 ? (
                <div className="hidden text-[28px] text-saffron md:block">→</div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <footer className="px-5 py-5 text-center text-xs text-muted">
        Annapurna · हर थाली के लिए एक सेतु — a bridge for every plate · Dhangadhi,
        Sudurpashchim, Nepal 🌾
      </footer>
    </div>
  )
}
