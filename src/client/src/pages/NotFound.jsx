import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'

export default function NotFound() {
  return (
    <div className="min-h-screen">
      <Navbar variant="public" />
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <div className="text-6xl">🍽️</div>
        <h1 className="mt-4 text-3xl">This plate is empty</h1>
        <p className="mt-2 text-[13px] text-muted">
          The page you were looking for doesn&apos;t exist.
        </p>
        <Link className="btn btn-forest mt-6" to="/">
          Back to Annapurna
        </Link>
      </div>
    </div>
  )
}
