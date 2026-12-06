import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import FlightsPage from './pages/FlightsPage'
import GatesPage from './pages/GatesPage'
import StaffPage from './pages/StaffPage'
import IncidentsPage from './pages/IncidentsPage'
import UsersPage from './pages/UsersPage'
import AutomationPage from './pages/AutomationPage'
import AnalyticsPage from './pages/AnalyticsPage'

// The map pulls in map shapes and geo code, so it loads on first visit.
const MapPage = lazy(() => import('./pages/MapPage'))

function Protected({ children, admin = false }) {
  const { user, loading, isAdmin } = useAuth()
  if (loading) return <div className="p-6 text-slate-500 sm:p-10" role="status">Loading…</div>
  if (!user) return <Navigate to="/login" replace />
  if (admin && !isAdmin) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="flights" element={<FlightsPage />} />
        <Route path="gates" element={<GatesPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="incidents" element={<IncidentsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="map" element={<Suspense fallback={<p className="text-sm text-slate-500" role="status">Loading map…</p>}><MapPage /></Suspense>} />
        <Route path="automation" element={<AutomationPage />} />
        <Route path="users" element={<Protected admin><UsersPage /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
