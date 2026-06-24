import { useState, useEffect } from 'react'
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { LayoutDashboard, Users, Send, CalendarDays, MessageCircle, Settings, ShieldCheck, LogOut, UserCircle, Megaphone, UserCheck, Layers, Bot, Menu, X, Clock } from 'lucide-react'
import { isConfigured } from '../lib/supabase'
import { signOut } from '../lib/auth'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from './Toast'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'Disparos', icon: Send },
  { to: '/campaigns', label: 'Campanhas', icon: Megaphone },
  { to: '/followups', label: 'Follow-ups', icon: Clock },
  { to: '/groups', label: 'Grupos', icon: Users },
  { to: '/calendar', label: 'Calendário', icon: CalendarDays },
  { to: '/settings', label: 'Configurações', icon: Settings },
]

const CRM_NAV = [
  { to: '/crm/people', label: 'Contatos', icon: UserCheck },
  { to: '/crm/funnels', label: 'Funis', icon: Layers },
]

const AI_NAV = [
  { to: '/ai-agents', label: 'Agentes IA', icon: Bot },
]

function ConfigBanner() {
  if (isConfigured) return null
  return (
    <div className="bg-status-failed/10 border-b border-status-failed/30 px-4 py-2 text-center text-xs text-status-failed">
      ⚠️ Supabase não configurado — crie um arquivo <code className="font-mono">.env</code> com{' '}
      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> para conectar ao banco.
    </div>
  )
}

function NavItem({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
          isActive
            ? 'bg-accent-soft text-accent font-medium'
            : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
        }`
      }
    >
      <Icon className="w-4 h-4" />
      {label}
    </NavLink>
  )
}

export default function Layout({ children }) {
  const { account, user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const isAdmin = account?.role === 'admin'
  const initials = account?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Close drawer on route change
  useEffect(() => { setDrawerOpen(false) }, [location.pathname])

  async function handleSignOut() {
    try {
      await signOut()
      navigate('/login')
    } catch (err) {
      toast.error(err.message || 'Erro ao sair.')
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-line bg-surface/40 backdrop-blur-sm">
        <div className="h-16 flex items-center gap-2.5 px-5 border-b border-line">
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shadow-glow">
            <MessageCircle className="w-5 h-5 text-[#0a0a0b]" strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-ink">Flow Gadget</p>
            <p className="text-[10px] text-ink-faint uppercase tracking-wider">WhatsApp Ops</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV.map(({ to, label, icon, end }) => (
            <NavItem key={to} to={to} label={label} icon={icon} end={end} />
          ))}
          {isAdmin && <NavItem to="/admin" label="Administração" icon={ShieldCheck} />}

          {/* CRM section */}
          <div className="pt-3 mt-2 border-t border-line">
            <p className="px-3 pb-1.5 text-[10px] font-semibold text-ink-ghost uppercase tracking-wider">CRM</p>
            {CRM_NAV.map(({ to, label, icon }) => (
              <NavItem key={to} to={to} label={label} icon={icon} />
            ))}
          </div>

          {/* IA section */}
          <div className="pt-3 mt-2 border-t border-line">
            <p className="px-3 pb-1.5 text-[10px] font-semibold text-ink-ghost uppercase tracking-wider">IA</p>
            {AI_NAV.map(({ to, label, icon }) => (
              <NavItem key={to} to={to} label={label} icon={icon} />
            ))}
          </div>
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-line space-y-1">
          <Link
            to="/profile"
            className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-surface-hover transition group"
          >
            <div className="w-7 h-7 rounded-full bg-accent-soft flex items-center justify-center text-accent text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink truncate">{account?.name || user?.email}</p>
              {account?.company && (
                <p className="text-[10px] text-ink-ghost truncate">{account.company}</p>
              )}
            </div>
            <UserCircle className="w-3.5 h-3.5 text-ink-ghost opacity-0 group-hover:opacity-100 transition" />
          </Link>

          <button
            onClick={handleSignOut}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-xs text-ink-muted hover:text-ink hover:bg-surface-hover transition w-full"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>

          <div className="flex items-center gap-2 px-2 py-1 text-xs text-ink-ghost">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isConfigured ? 'bg-accent' : 'bg-status-failed'
              }`}
            />
            {isConfigured ? 'Conectado ao Supabase' : 'Desconectado'}
          </div>
        </div>
      </aside>

      {/* Conteúdo */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar mobile */}
        <header className="md:hidden h-14 flex items-center justify-between px-4 border-b border-line bg-surface/60 backdrop-blur sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="btn-ghost !px-2 !py-2"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-[#0a0a0b]" strokeWidth={2.5} />
              </div>
              <span className="text-sm font-semibold">Flow Gadget</span>
            </div>
          </div>
          <Link to="/profile" className="w-7 h-7 rounded-full bg-accent-soft flex items-center justify-center text-accent text-xs font-semibold">
            {initials}
          </Link>
        </header>

        <ConfigBanner />

        {/* Mobile drawer */}
        {drawerOpen && (
          <>
            {/* Backdrop */}
            <div
              className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
            />
            {/* Drawer panel */}
            <aside className="md:hidden fixed inset-y-0 left-0 z-50 w-72 flex flex-col border-r border-line bg-surface shadow-pop animate-scale-in origin-left">
              <div className="h-14 flex items-center justify-between px-4 border-b border-line shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shadow-glow">
                    <MessageCircle className="w-5 h-5 text-[#0a0a0b]" strokeWidth={2.5} />
                  </div>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold text-ink">Flow Gadget</p>
                    <p className="text-[10px] text-ink-faint uppercase tracking-wider">WhatsApp Ops</p>
                  </div>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="btn-ghost !px-2 !py-2"
                  aria-label="Fechar menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                {NAV.map(({ to, label, icon, end }) => (
                  <NavItem key={to} to={to} label={label} icon={icon} end={end} />
                ))}
                {isAdmin && <NavItem to="/admin" label="Administração" icon={ShieldCheck} />}

                <div className="pt-3 mt-2 border-t border-line">
                  <p className="px-3 pb-1.5 text-[10px] font-semibold text-ink-ghost uppercase tracking-wider">CRM</p>
                  {CRM_NAV.map(({ to, label, icon }) => (
                    <NavItem key={to} to={to} label={label} icon={icon} />
                  ))}
                </div>

                <div className="pt-3 mt-2 border-t border-line">
                  <p className="px-3 pb-1.5 text-[10px] font-semibold text-ink-ghost uppercase tracking-wider">IA</p>
                  {AI_NAV.map(({ to, label, icon }) => (
                    <NavItem key={to} to={to} label={label} icon={icon} />
                  ))}
                </div>
              </nav>

              <div className="p-3 border-t border-line space-y-1 shrink-0">
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-surface-hover transition group"
                >
                  <div className="w-7 h-7 rounded-full bg-accent-soft flex items-center justify-center text-accent text-xs font-semibold shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink truncate">{account?.name || user?.email}</p>
                    {account?.company && (
                      <p className="text-[10px] text-ink-ghost truncate">{account.company}</p>
                    )}
                  </div>
                  <UserCircle className="w-3.5 h-3.5 text-ink-ghost opacity-0 group-hover:opacity-100 transition" />
                </Link>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-xs text-ink-muted hover:text-ink hover:bg-surface-hover transition w-full"
                >
                  <LogOut className="w-4 h-4" />
                  Sair
                </button>
                <div className="flex items-center gap-2 px-2 py-1 text-xs text-ink-ghost">
                  <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-accent' : 'bg-status-failed'}`} />
                  {isConfigured ? 'Conectado ao Supabase' : 'Desconectado'}
                </div>
              </div>
            </aside>
          </>
        )}

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">{children}</div>
        </main>
      </div>
    </div>
  )
}
