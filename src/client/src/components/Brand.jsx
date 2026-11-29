import { Link } from 'react-router-dom'

/** The wordmark + arch mark. `subtitle` is the small uppercase line. */
export default function Brand({ subtitle, to = '/' }) {
  return (
    <Link to={to} className="flex shrink-0 items-center gap-2.5 no-underline">
      <span className="logo-mark" aria-hidden>
        अ
      </span>
      <span className="logo-name">
        Annapurna
        {subtitle ? <small>{subtitle}</small> : null}
      </span>
    </Link>
  )
}
