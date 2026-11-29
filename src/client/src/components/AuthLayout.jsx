import Navbar from './Navbar'

/** Split card used by Login and Register: forest story panel + form. */
export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen">
      <Navbar variant="public" />
      <div className="mx-auto max-w-[980px] px-5 py-10 md:px-10 md:py-14">
        <div className="grid overflow-hidden rounded-[24px] border border-line bg-white shadow-[0_24px_60px_rgba(18,63,43,0.10)] md:grid-cols-[.85fr_1.15fr]">
          <aside className="hidden flex-col justify-between bg-forest p-9 md:flex">
            <div className="flex items-center gap-2.5">
              <span className="grid h-[38px] w-[38px] place-items-center rounded-[50%_50%_12px_12px] bg-[#F5E9C8] font-display text-xl font-bold text-forest">
                अ
              </span>
              <span className="font-display text-[22px] font-bold text-[#F5E9C8]">
                Annapurna
              </span>
            </div>

            <div>
              <p className="font-display text-[30px] leading-tight font-semibold text-[#F5E9C8]">
                Good food deserves a <em className="text-saffron italic">second life.</em>
              </p>
              <ul className="mt-6 space-y-3 text-[12.5px] text-[#B9CDBC]">
                <li>🍽️ Post surplus in 30 seconds — daily or once</li>
                <li>🤝 Claim a pickup in one tap</li>
                <li>🎉 Weddings, parties &amp; family feasts welcome</li>
              </ul>
            </div>

            <div className="text-[11px] font-semibold tracking-[0.14em] text-[#7A9E7E] uppercase">
              Dhangadhi · Sudurpashchim, Nepal
            </div>
          </aside>

          <div className="p-6 md:p-10">{children}</div>
        </div>
      </div>
    </div>
  )
}
