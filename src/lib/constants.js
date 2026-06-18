// Configuração central de tipos de mensagem e status.
// Mantém os enums do banco em sincronia com a UI (rótulos, ícones, cores).

export const MESSAGE_TYPES = {
  text: {
    value: 'text',
    label: 'Texto',
    icon: 'MessageSquare',
    description: 'Mensagem de texto puro (com emojis)',
    requires: ['content'],
  },
  image: {
    value: 'image',
    label: 'Imagem',
    icon: 'Image',
    description: 'Imagem com URL + legenda opcional',
    requires: ['media_url'],
  },
  video: {
    value: 'video',
    label: 'Vídeo',
    icon: 'Video',
    description: 'Vídeo com URL + legenda opcional',
    requires: ['media_url'],
  },
  audio: {
    value: 'audio',
    label: 'Áudio',
    icon: 'Mic',
    description: 'Áudio com URL',
    requires: ['media_url'],
  },
  document: {
    value: 'document',
    label: 'Documento',
    icon: 'FileText',
    description: 'Arquivo com URL e nome',
    requires: ['media_url'],
  },
  poll: {
    value: 'poll',
    label: 'Enquete',
    icon: 'BarChart3',
    description: 'Enquete com pergunta e opções',
    requires: ['poll_question', 'poll_options'],
  },
}

export const MESSAGE_TYPE_LIST = Object.values(MESSAGE_TYPES)

export const TASK_STATUS = {
  pending: { value: 'pending', label: 'Pendente', color: '#eab308', icon: 'Clock' },
  sending: { value: 'sending', label: 'Enviando', color: '#3b82f6', icon: 'Loader' },
  sent: { value: 'sent', label: 'Enviado', color: '#22c55e', icon: 'CheckCircle2' },
  failed: { value: 'failed', label: 'Falhou', color: '#ef4444', icon: 'XCircle' },
  cancelled: { value: 'cancelled', label: 'Cancelado', color: '#71717a', icon: 'Ban' },
}

export const TASK_STATUS_LIST = Object.values(TASK_STATUS)

export const TIMEZONE = 'America/Sao_Paulo'

// Regras de ações permitidas por status (espelham as regras de negócio da spec)
export const can = {
  edit:    (status) => status === 'pending',
  cancel:  (status) => status === 'pending' || status === 'failed',
  retry:   (status) => status === 'failed',
  sendNow: (status) => status === 'pending',
  delete:  () => true,
}
