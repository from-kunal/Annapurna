/** Friendly empty/zero state used by the feed, claims and listings pages. */
export default function EmptyState({ emoji = '🌾', title, children, action }) {
  return (
    <div className="rounded-[18px] border border-dashed border-line bg-white/60 px-6 py-14 text-center">
      <div className="text-5xl">{emoji}</div>
      <h3 className="mt-3 text-xl">{title}</h3>
      {children ? (
        <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-muted">{children}</p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  )
}
