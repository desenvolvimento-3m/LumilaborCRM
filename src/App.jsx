import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Tasks from './pages/Tasks'
import Groups from './pages/Groups'
import Calendar from './pages/Calendar'
import Settings from './pages/Settings'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Profile from './pages/Profile'
import Admin from './pages/Admin'
import Campaigns from './pages/Campaigns'
import Followups from './pages/Followups'
import People from './pages/crm/People'
import Funnels from './pages/crm/Funnels'
import FunnelKanban from './pages/crm/FunnelKanban'
import AIAgents from './pages/ai/AIAgents'
import AIAgentDetail from './pages/ai/AIAgentDetail'
import InvitePage from './pages/InvitePage'

function Spinner() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <span className="w-7 h-7 border-2 border-accent border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

/** Redirect logged-in users away from /login and /signup */
function AuthRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  if (user) return <Navigate to="/" replace />
  return children
}

/** Require authentication to access app */
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  return children
}

/** Require admin role */
function AdminRoute({ children }) {
  const { account } = useAuth()
  if (account?.role !== 'admin') return <Navigate to="/" replace />
  return children
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/invite" element={<InvitePage />} />
      <Route path="/login" element={<AuthRoute><Login /></AuthRoute>} />
      <Route path="/signup" element={<AuthRoute><Signup /></AuthRoute>} />

      {/* Protected app pages (wrapped in Layout) */}
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/groups" element={<Groups />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/campaigns" element={<Campaigns />} />
                <Route path="/followups" element={<Followups />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
                <Route path="/crm/people" element={<People />} />
                <Route path="/crm/funnels" element={<Funnels />} />
                <Route path="/crm/funnels/:id" element={<FunnelKanban />} />
                <Route path="/ai-agents" element={<AIAgents />} />
                <Route path="/ai-agents/:id" element={<AIAgentDetail />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ToastProvider>
  )
}
