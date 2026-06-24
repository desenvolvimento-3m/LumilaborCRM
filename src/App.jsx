import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'

// Route-based code splitting — each page loaded on demand
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Groups = lazy(() => import('./pages/Groups'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Settings = lazy(() => import('./pages/Settings'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const Profile = lazy(() => import('./pages/Profile'))
const Admin = lazy(() => import('./pages/Admin'))
const Campaigns = lazy(() => import('./pages/Campaigns'))
const Followups = lazy(() => import('./pages/Followups'))
const People = lazy(() => import('./pages/crm/People'))
const Funnels = lazy(() => import('./pages/crm/Funnels'))
const FunnelKanban = lazy(() => import('./pages/crm/FunnelKanban'))
const AIAgents = lazy(() => import('./pages/ai/AIAgents'))
const AIAgentDetail = lazy(() => import('./pages/ai/AIAgentDetail'))
const InvitePage = lazy(() => import('./pages/InvitePage'))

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
    <Suspense fallback={<Spinner />}>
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
                <Suspense fallback={<Spinner />}>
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
                </Suspense>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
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
