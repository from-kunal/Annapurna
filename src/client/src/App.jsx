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

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/leaderboard" element={<AdminDashboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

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
