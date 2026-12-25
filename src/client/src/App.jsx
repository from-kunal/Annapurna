import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import ToastHost from './components/Toast'

const AddListing = lazy(() => import('./pages/AddListing'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const Feed = lazy(() => import('./pages/Feed'))
const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const MyClaims = lazy(() => import('./pages/MyClaims'))
const MyListings = lazy(() => import('./pages/MyListings'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Register = lazy(() => import('./pages/Register'))
const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'))
const SupermarketDashboard = lazy(() => import('./pages/SupermarketDashboard'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))

export default function App() {
  return (
    <>
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center text-muted" role="status">
            Loading page...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/leaderboard" element={<AdminDashboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />

          {/* NGO only */}
          <Route element={<ProtectedRoute role="ngo" />}>
            <Route path="/feed" element={<Feed />} />
            <Route path="/my-claims" element={<MyClaims />} />
          </Route>

          {/* Donor only */}
          <Route element={<ProtectedRoute role="donor" />}>
            <Route path="/my-listings" element={<MyListings />} />
            <Route path="/add-food" element={<AddListing />} />
          </Route>

          {/* Supermarket and customer */}
          <Route element={<ProtectedRoute role="supermarket" />}>
            <Route path="/supermarket/dashboard" element={<SupermarketDashboard />} />
            <Route path="/supermarket/listings" element={<MyListings />} />
            <Route path="/add-product" element={<AddListing />} />
          </Route>
          <Route element={<ProtectedRoute role="customer" />}>
            <Route path="/customer/dashboard" element={<CustomerDashboard />} />
            <Route path="/customer/feed" element={<Feed />} />
            <Route path="/customer/claims" element={<MyClaims />} />
          </Route>

          {/* Admin only */}
          <Route element={<ProtectedRoute role="admin" />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      <ToastHost />
    </>
  )
}
