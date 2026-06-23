import { useSearchParams } from 'react-router-dom'
import { Send, Megaphone, MessageCircle, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import DashboardDisparos from './dashboard/DashboardDisparos'
import DashboardCampanhas from './dashboard/DashboardCampanhas'
import DashboardAtendimentos from './dashboard/DashboardAtendimentos'
import DashboardFunil from './dashboard/DashboardFunil'

const TABS = [
  { key: 'disparos', label: 'Disparos', icon: Send },
  { key: 'campanhas', label: 'Campanhas', icon: Megaphone },
  { key: 'atendimentos', label: 'Atendimentos', icon: MessageCircle },
  { key: 'funil', label: 'Funil', icon: Layers },
]

const SUBTITLES = {
  disparos: 'Visão geral dos seus disparos no WhatsApp',
  campanhas: 'Resumo das suas campanhas de envio',
  atendimentos: 'Conversas do dia com agentes de IA',
  funil: 'Conversão entre etapas dos seus funis',
}

const VIEW_COMPONENTS = {
  disparos: DashboardDisparos,
  campanhas: DashboardCampanhas,
  atendimentos: DashboardAtendimentos,
  funil: DashboardFunil,
}

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view = searchParams.get('view') || 'disparos'
  const ActiveView = VIEW_COMPONENTS[view] || DashboardDisparos

  function setView(key) {
    if (key === 'disparos') {
      setSearchParams({})
    } else {
      setSearchParams({ view: key })
    }
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={SUBTITLES[view] || SUBTITLES.disparos}
        action={
          view === 'disparos' ? (
            <Link to="/tasks" className="btn-primary">
              <Send className="w-4 h-4" />
              Novo disparo
            </Link>
          ) : view === 'campanhas' ? (
            <Link to="/campaigns" className="btn-primary">
              <Megaphone className="w-4 h-4" />
              Nova campanha
            </Link>
          ) : null
        }
      />

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto mb-6 border-b border-line -mt-2">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium whitespace-nowrap transition border-b-2 -mb-px ${
              view === key
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-faint hover:text-ink hover:border-line'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      <ActiveView />
    </>
  )
}
