# WhatsApp Scheduler — Frontend

Interface de operações para agendar disparos em grupos de WhatsApp via Evolution API.
Consome diretamente o banco **Supabase** (RLS desabilitado, `anon key`).

Stack: **React + Vite**, **Tailwind CSS**, **@supabase/supabase-js**, **date-fns / date-fns-tz**, **react-router-dom**, **lucide-react**.

---

## 1. Pré-requisitos

- Node.js 18+ e npm

## 2. Instalação

```bash
npm install
```

## 3. Configurar credenciais do Supabase

Copie o arquivo de exemplo e preencha a `anon key`:

```bash
cp .env.example .env
```

Edite o `.env`:

```env
VITE_SUPABASE_URL=https://vujejandbdapnmivikqy.supabase.co
VITE_SUPABASE_ANON_KEY=sua_anon_key_aqui
```

> A `anon key` está em **Settings > API** no painel do Supabase.
> Use apenas a `anon key` — **nunca** a `service_role key` no frontend.

Enquanto o `.env` não estiver configurado, o app abre normalmente mas exibe um
banner de aviso e as telas mostram erro de conexão.

## 4. Rodar em desenvolvimento

```bash
npm run dev
```

Acesse `http://localhost:5173`.

## 5. Build de produção

```bash
npm run build      # gera a pasta dist/
npm run preview    # serve o build localmente para conferência
```

O conteúdo de `dist/` é estático e pode ser publicado na Vercel, Netlify, etc.
(Por usar `react-router`, configure o host para redirecionar todas as rotas para `index.html`.)

---

## Estrutura

```
src/
├── lib/
│   ├── supabase.js      Cliente Supabase (lê o .env)
│   ├── constants.js     Enums (tipos de mensagem, status), regras de ação
│   ├── queries.js       Todas as queries/mutations do banco
│   ├── validation.js    Validações espelhando as constraints CHECK
│   └── format.js        Datas e timezone (America/Sao_Paulo)
├── hooks/
│   └── useAsync.js       Data-fetching simples (loading/error/refetch)
├── components/          Layout, Modal, Toast, Badges, MiniCalendar, States...
└── pages/
    ├── Dashboard.jsx    Cards de resumo + timeline + mini-calendário
    ├── Tasks.jsx        Lista de disparos (filtros, expandir, ações)
    ├── TaskForm.jsx     Criar/editar disparo (campos dinâmicos por tipo)
    ├── Groups.jsx       CRUD de grupos + histórico
    └── Calendar.jsx     Calendário mensal com indicadores por status
```

## Funcionalidades

- **Dashboard** — grupos ativos, pendentes hoje, próximos 7 dias, falhas; timeline (`upcoming_tasks`) e mini-calendário.
- **Disparos** — listagem (view `tasks_with_groups`) com filtros por status e tipo, status agregado por grupo, expandir para ver status individual (`task_groups`), e ações: editar (só `pending`), cancelar (`pending`/`failed`), reenviar (`failed`), excluir (qualquer status, com confirmação).
- **Novo/editar disparo** — campos mudam conforme o tipo (text, image, video, audio, document, poll); enquete com opções dinâmicas (mín. 2); seleção de grupos com "Todos os ativos"; validação antes de enviar.
- **Grupos** — criar/editar/ativar/desativar/excluir; aviso ao desativar grupo com tasks pendentes; histórico de disparos por grupo.
- **Calendário** — visão mensal, cores por status, painel do dia selecionado.

## Notas técnicas

- O agendamento (`scheduled_at`) é digitado no fuso **America/Sao_Paulo** e convertido para ISO com offset antes de gravar.
- Ao criar/editar uma task, os vínculos em `task_groups` são gravados em seguida; excluir uma task remove os vínculos via CASCADE no banco.
- O campo `updated_at` nunca é enviado manualmente (trigger no banco cuida disso).
- Apenas os campos relevantes a cada `message_type` são enviados, para não violar as constraints CHECK.

> Este frontend **agenda e gerencia** os disparos no banco. O envio efetivo às
> Evolution API (mudando o status para `sending`/`sent`/`failed`) é responsabilidade
> do seu worker/backend que consome a fila — fora do escopo desta interface.
# Flowpp
