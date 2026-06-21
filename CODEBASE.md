# WhatsOp — Documentação Técnica do Código

Guia técnico para entender a estrutura do projeto e fazer alterações manualmente.

---

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 18 + Vite |
| Roteamento | React Router v6 |
| Estilização | Tailwind CSS + design system próprio (dark) |
| Backend / DB | Supabase (PostgreSQL + Auth) |
| Ícones | lucide-react |
| Drag & Drop | @dnd-kit/core + @dnd-kit/sortable |
| Datas | date-fns + date-fns-tz |
| CSV | papaparse |

---

## Estrutura de Arquivos

```
src/
├── main.jsx              # Entry point — monta <App /> no DOM
├── App.jsx               # Rotas e guards de autenticação
├── index.css             # Design tokens (variáveis CSS), classes globais
│
├── components/           # Componentes reutilizáveis
│   ├── Layout.jsx        # Sidebar + nav + header mobile
│   ├── Modal.jsx         # Modal base (sizes: sm/md/lg)
│   ├── Toast.jsx         # Sistema de notificações
│   ├── PageHeader.jsx    # Cabeçalho de página com título e ações
│   ├── States.jsx        # LoadingState, ErrorState, EmptyState
│   ├── Badges.jsx        # Badges de status (pending, sent, failed…)
│   ├── ConfirmDialog.jsx # Dialog de confirmação (ex: "Tem certeza?")
│   └── MiniCalendar.jsx  # Calendário compacto do Dashboard
│
├── contexts/
│   └── AuthContext.jsx   # user, account, loading via useAuth()
│
├── hooks/
│   └── useAsync.js       # Hook de data fetching: { data, loading, error, refetch }
│
├── lib/                  # Lógica de negócio e integrações
│   ├── supabase.js       # Cliente Supabase
│   ├── auth.js           # signIn, signUp, signOut, getProfile, updateProfile
│   ├── queries.js        # Todas as queries do banco (grupos, tasks)
│   ├── evolutionApi.js   # API Evolution (instâncias, send, fetchGroups)
│   ├── campaigns.js      # Campanhas (CRUD + contatos + execuções)
│   ├── crm.js            # CRM (pessoas, funis, estágios, leads)
│   ├── aiAgents.js       # Agentes de IA
│   ├── constants.js      # Constantes globais
│   ├── format.js         # Formatação de datas, texto, etc.
│   └── validation.js     # Funções de validação de formulários
│
└── pages/                # Uma página = uma rota
    ├── Dashboard.jsx     # /
    ├── Tasks.jsx         # /tasks
    ├── Groups.jsx        # /groups
    ├── Calendar.jsx      # /calendar
    ├── Settings.jsx      # /settings — CRUD instâncias Evolution
    ├── Campaigns.jsx     # /campaigns
    ├── CampaignForm.jsx  # Modal criar/editar campanha
    ├── CampaignDetail.jsx# Modal detalhes + disparar campanha
    ├── TaskForm.jsx      # Modal criar/editar task
    ├── TaskGroupsDetail.jsx # Detalhe por grupo dentro de uma task
    ├── GroupForm.jsx     # Modal criar/editar grupo
    ├── GroupHistory.jsx  # Modal histórico de tarefas de um grupo
    ├── EvolutionImportModal.jsx # Modal importar grupos da Evolution
    ├── Login.jsx         # /login
    ├── Signup.jsx        # /signup
    ├── Profile.jsx       # /profile
    ├── Admin.jsx         # /admin (admin only)
    ├── crm/
    │   ├── People.jsx        # /crm/people
    │   ├── PersonForm.jsx    # Modal criar/editar pessoa
    │   ├── PersonDetail.jsx  # Modal detalhe da pessoa
    │   ├── Funnels.jsx       # /crm/funnels
    │   ├── FunnelForm.jsx    # Modal criar/editar funil
    │   ├── FunnelKanban.jsx  # /crm/funnels/:id — board kanban
    │   ├── StagesManager.jsx # Gerenciar estágios do funil
    │   ├── LeadDetail.jsx    # Modal detalhe do lead no kanban
    │   └── CsvImport.jsx     # Modal importar CSV de contatos
    └── ai/
        ├── AIAgents.jsx      # /ai-agents
        ├── AIAgentForm.jsx   # Modal criar/editar agente
        └── AIAgentDetail.jsx # /ai-agents/:id — config + conversas
```

---

## Roteamento (App.jsx)

O `App.jsx` define três tipos de rotas:

```
AuthRoute      → redireciona para / se já logado (ex: /login, /signup)
ProtectedRoute → redireciona para /login se não logado
AdminRoute     → redireciona para / se não for admin
```

**Mapa de rotas:**

| Rota | Página | Guarda |
|------|--------|--------|
| `/login` | Login.jsx | AuthRoute |
| `/signup` | Signup.jsx | AuthRoute |
| `/` | Dashboard.jsx | ProtectedRoute |
| `/tasks` | Tasks.jsx | ProtectedRoute |
| `/groups` | Groups.jsx | ProtectedRoute |
| `/calendar` | Calendar.jsx | ProtectedRoute |
| `/settings` | Settings.jsx | ProtectedRoute |
| `/campaigns` | Campaigns.jsx | ProtectedRoute |
| `/profile` | Profile.jsx | ProtectedRoute |
| `/admin` | Admin.jsx | AdminRoute |
| `/crm/people` | People.jsx | ProtectedRoute |
| `/crm/funnels` | Funnels.jsx | ProtectedRoute |
| `/crm/funnels/:id` | FunnelKanban.jsx | ProtectedRoute |
| `/ai-agents` | AIAgents.jsx | ProtectedRoute |
| `/ai-agents/:id` | AIAgentDetail.jsx | ProtectedRoute |

Para adicionar uma nova rota, basta:
1. Criar o arquivo em `src/pages/`
2. Importar em `App.jsx`
3. Adicionar dentro do `<Routes>` com o guarda adequado

---

## Autenticação (AuthContext)

Tudo que precisar do usuário logado usa o hook:

```jsx
import { useAuth } from '../contexts/AuthContext'

const { user, account, loading, setAccount } = useAuth()
```

- **`user`** — objeto Supabase Auth (tem `user.id`, `user.email`)
- **`account`** — registro da tabela `accounts` do banco (tem `account.name`, `account.role`, `account.company`)
- **`loading`** — true enquanto carrega sessão
- **`setAccount`** — atualiza o account no contexto (usar após editar perfil)

O contexto lê a sessão do Supabase no mount e escuta mudanças via `onAuthStateChange`.

---

## Data Fetching (useAsync)

Hook padrão para buscar dados:

```jsx
import useAsync from '../hooks/useAsync'
import { listGroups } from '../lib/queries'

const { data: groups, loading, error, refetch } = useAsync(() => listGroups(), [])
```

- Roda `fn()` no mount e sempre que `deps` mudar
- `refetch()` para recarregar manualmente (ex: após criar um item)
- `setData()` para atualizar localmente sem refetch (otimistic UI)
- Não faz retry automático em erro

---

## Banco de Dados — Tabelas Principais

### groups
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | uuid | PK |
| name | text | Nome do grupo |
| whatsapp_id | text | JID do WhatsApp (ex: `1234567890@g.us`) |
| description | text | Descrição opcional |
| active | bool | Se está ativo |
| account_id | uuid | FK → accounts |

### tasks
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | uuid | PK |
| message_type | text | `text`, `image`, `video`, `audio`, `document`, `poll` |
| send_mode | text | `scheduled` ou `manual` |
| scheduled_at | timestamptz | Nullable quando manual |
| evolution_instance_id | uuid | FK → evolution_instances |
| content, media_url, etc. | text | Campos de conteúdo por tipo |
| status | text | `pending`, `sending`, `sent`, `failed`, `cancelled` |
| account_id | uuid | FK → accounts |

### task_groups (many-to-many tasks ↔ groups)
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| task_id | uuid | FK → tasks |
| group_id | uuid | FK → groups |
| status | text | Status por grupo |
| sent_at | timestamptz | Quando enviou |
| error_message | text | Erro se falhou |

### campaigns + campaign_contacts + campaign_executions
- `campaigns` — configuração da campanha (igual a tasks mas para listas de contatos)
- `campaign_contacts` — contatos individuais com status por contato
- `campaign_executions` — histórico de execuções com stats

### CRM
- `crm_people` — contatos/leads (nome, whatsapp, email, linkedin, niche)
- `crm_funnels` — funis de venda
- `crm_funnel_stages` — estágios do funil (ordenados por `position`)
- `crm_funnel_leads` — leads em cada estágio (many-to-many people ↔ stages)

### Views úteis
- `tasks_with_groups` — tasks + contagem e nomes dos grupos
- `upcoming_tasks` — tasks pending/scheduled ordenadas por data
- `campaigns_progress` — campanhas + stats de contatos
- `crm_funnels_summary` — funis + contagem de estágios e leads
- `crm_leads_full` — leads com dados da pessoa + estágio

---

## src/lib/queries.js — Referência Rápida

Todas as queries do banco de grupos e tasks:

```javascript
// Grupos
listGroups(onlyActive?)              → array de groups
createGroup(payload)                 → group criado
updateGroup(id, payload)             → group atualizado
setGroupActive(id, active)           → toggle ativo/inativo
deleteGroup(id)                      → void
countPendingTasksForGroup(groupId)   → número
listTasksForGroup(groupId)           → tasks do grupo

// Tasks
listTasks()                          → tasks com info dos grupos
listUpcomingTasks()                  → tasks pendentes/agendadas
listTaskGroups(taskId)               → grupos de uma task
createTask(form, groupIds[])         → task criada + task_groups
updateTask(taskId, form, groupIds[]) → task atualizada + recria task_groups
setTaskStatus(taskId, status, extra) → void
retryTask(taskId)                    → reset de failed para pending
deleteTask(taskId)                   → void
updateTaskGroupStatus(taskId, groupId, status, extra) → void
```

---

## src/lib/evolutionApi.js — Referência Rápida

```javascript
// Instâncias (salvas no Supabase)
getInstances()                 → array de instâncias
getInstanceById(id)            → instância ou null
addInstance(form)              → instância criada
updateInstance(id, form)       → instância atualizada
deleteInstance(id)             → void
hasInstances()                 → boolean
migrateFromLocalStorage()      → migração localStorage → Supabase

// Chamadas HTTP à Evolution API
fetchEvolutionGroups(instanceId)     → array de grupos do WhatsApp
testConnection(inst)                 → { ok, message }
sendMessage(instanceId, jid, task)   → resposta da API
```

**Como a Evolution recebe o JID:**
- Grupos: `NUMEROID@g.us`
- Contatos individuais: `5598999999999@s.whatsapp.net`

**Endpoints que usa:**
- `GET {baseUrl}/group/fetchAllGroups/{instance}?getParticipants=false`
- `POST {baseUrl}/message/sendText/{instance}`
- `POST {baseUrl}/message/sendMedia/{instance}`
- `POST {baseUrl}/message/sendPoll/{instance}`

---

## src/lib/campaigns.js — Referência Rápida

```javascript
listCampaigns()                       → campanhas com stats
createCampaign(form)                  → campanha (status='draft')
updateCampaign(id, form)              → atualizada
setCampaignStatus(id, status, extra)  → void
deleteCampaign(id)                    → void

addContacts(campaignId, contacts[])   → void (bulk insert)
listContacts(campaignId)              → contatos
updateContactStatus(id, status, extra)→ void

listExecutions(campaignId)            → execuções
createExecution(campaignId, by)       → execução criada
finishExecution(executionId, stats)   → void

parseContacts(rawText)                → { contacts: [{phone, name}], failed: [] }
validateCampaign(form, contacts)      → { fieldName: 'msg de erro' }
```

---

## src/lib/crm.js — Referência Rápida

```javascript
// Pessoas
listPeople(search?)                  → pessoas
createPerson(form)                   → pessoa
createPeople(rows[])                 → bulk insert
updatePerson(id, form)               → pessoa
deletePerson(id)                     → void
getPersonFunnels(personId)           → funis que a pessoa está

// Funis
listFunnels()                        → funis com stats
getFunnel(id)                        → funil
createFunnel(form, stages?)          → funil + estágios opcionais
updateFunnel(id, form)               → funil
deleteFunnel(id)                     → void

// Estágios
listStages(funnelId)                 → estágios ordenados
createStage(funnelId, name, color, position) → estágio
updateStage(id, updates)             → estágio
deleteStage(id)                      → void
reorderStages(stages[])              → bulk update position

// Leads / Kanban
loadKanban(funnelId)                 → leads agrupados por estágio
addLeadToFunnel(funnelId, stageId, personId, position) → lead
updateLead(id, updates)              → lead
removeLeadFromFunnel(funnelId, personId) → void
persistLeadsOrder(leads[])           → bulk update position
```

---

## Design System

### Classes de botões
```
btn-primary   → fundo verde accent (ação principal)
btn-secondary → fundo elevado com borda (ação secundária)
btn-ghost     → transparente, só texto (ação terciária)
btn-danger    → vermelho (ação destrutiva)
```

### Classes de cores de texto
```
text-ink          → texto principal (#fafafa)
text-ink-muted    → secundário (#a1a1aa)
text-ink-faint    → terciário (#71717a)
text-ink-ghost    → disabled (#52525b)
text-accent       → verde WhatsApp (#22c55e)
```

### Classes de superfície/fundo
```
bg-surface        → camada padrão (#121214)
bg-surface-raised → camada elevada (#18181b)
bg-surface-hover  → hover state (#1e1e22)
bg-accent-soft    → verde suave (rgba 12%)
```

### Cards e chips
```
card    → superficie com borda e sombra
chip    → badge/pill pequeno
```

### Status badges (src/components/Badges.jsx)
Os status de tasks e campanhas têm badges com cores:
- `pending` → amarelo
- `sending` → azul
- `sent` → verde
- `failed` → vermelho
- `cancelled` → cinza

---

## Toasts (notificações)

```jsx
import { useToast } from '../components/Toast'

const toast = useToast()
toast.success('Grupo criado!')
toast.error('Erro ao salvar.')
```

---

## Padrão de uma Página

Toda página segue esse padrão:

```jsx
import { useAsync } from '../hooks/useAsync'
import { useToast } from '../components/Toast'
import { listItems, deleteItem } from '../lib/queries'
import { LoadingState, ErrorState, EmptyState } from '../components/States'
import PageHeader from '../components/PageHeader'

export default function MinhaPage() {
  const toast = useToast()
  const { data: items, loading, error, refetch } = useAsync(() => listItems(), [])

  async function handleDelete(id) {
    await deleteItem(id)
    toast.success('Deletado!')
    refetch()
  }

  if (loading) return <LoadingState />
  if (error) return <ErrorState message={error.message} onRetry={refetch} />

  return (
    <div>
      <PageHeader title="Minha Página" actions={<button>Novo</button>} />
      {items.length === 0
        ? <EmptyState message="Nenhum item ainda." />
        : items.map(item => <div key={item.id}>{item.name}</div>)
      }
    </div>
  )
}
```

---

## Padrão de uma Query (lib/)

Toda função em `lib/queries.js` segue:

```javascript
import { supabase } from './supabase'
import { getAccountId } from './auth'

export async function listItems() {
  const accountId = await getAccountId()
  const { data, error } = await supabase
    .from('my_table')
    .select('*')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
```

- Sempre filtra por `account_id` — nunca retorna dados de outras contas
- Sempre lança o erro para o chamador tratar (o `useAsync` captura e expõe via `error`)

---

## Variáveis de Ambiente

Arquivo `.env` na raiz (copiar de `.env.example`):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbG...
```

Acessadas em código via `import.meta.env.VITE_SUPABASE_URL`.

---

## Como fazer alterações comuns

### Adicionar um campo novo a uma tabela
1. Rodar migration no Supabase (SQL)
2. Atualizar a função de query em `lib/queries.js` ou `lib/campaigns.js` etc.
3. Atualizar o formulário na página correspondente (`src/pages/`)

### Adicionar um item ao menu lateral
Editar `src/components/Layout.jsx` — arrays `NAV`, `CRM_NAV` ou `AI_NAV`.

### Adicionar uma nova página
1. Criar `src/pages/MinhaPagina.jsx`
2. Importar e registrar rota em `src/App.jsx`
3. Adicionar link no `Layout.jsx` se for item de menu

### Mudar cores do design
Editar `tailwind.config.js` — objeto `theme.extend.colors`. O CSS gerado é automático.

### Adicionar um tipo de mensagem novo
1. Atualizar a constante em `src/lib/constants.js`
2. Atualizar `buildTaskPayload()` em `lib/queries.js`
3. Atualizar `sendMessage()` em `lib/evolutionApi.js`
4. Adicionar o bloco de campos no `TaskForm.jsx` e `CampaignForm.jsx`
