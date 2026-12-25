import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import ToastHost from './components/Toast'
import AddListing from './pages/AddListing'
import AdminDashboard from './pages/AdminDashboard'
import Feed from './pages/Feed'
import Landing from './pages/Landing'
import Login from './pages/Login'
import MyClaims from './pages/MyClaims'
import MyListings from './pages/MyListings'
import NotFound from './pages/NotFound'
import Register from './pages/Register'
import CustomerDashboard from './pages/CustomerDashboard'
import SupermarketDashboard from './pages/SupermarketDashboard'
import VerifyEmail from './pages/VerifyEmail'

export default function App() {
  return (
    <>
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

      <ToastHost />
    </>
  )
}
