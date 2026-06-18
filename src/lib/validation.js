// Validações de front-end que espelham as constraints CHECK do banco,
// para dar feedback antes de bater no Supabase.

export function validateGroup(form) {
  const errors = {}
  if (!form.name?.trim()) errors.name = 'Informe o nome do grupo'
  if (!form.whatsapp_id?.trim()) {
    errors.whatsapp_id = 'Informe o JID do grupo'
  } else if (!/@g\.us$/.test(form.whatsapp_id.trim())) {
    errors.whatsapp_id = 'O JID de grupo deve terminar com "@g.us"'
  }
  return errors
}

export function validateTask(form, groupIds) {
  const errors = {}

  if (form.send_mode !== 'manual') {
    if (!form.scheduled_at) {
      errors.scheduled_at = 'Defina data e hora'
    } else if (new Date(form.scheduled_at).getTime() <= Date.now()) {
      errors.scheduled_at = 'O agendamento deve ser no futuro'
    }
  }

  if (!form.evolution_instance_id) {
    errors.evolution_instance_id = 'Selecione uma instância Evolution'
  }

  if (!groupIds || groupIds.length === 0) {
    errors.groups = 'Selecione ao menos um grupo'
  }

  switch (form.message_type) {
    case 'text':
      if (!form.content?.trim()) errors.content = 'O texto é obrigatório'
      break
    case 'image':
    case 'video':
    case 'audio':
    case 'document':
      if (!form.media_url?.trim()) {
        errors.media_url = 'A URL da mídia é obrigatória'
      } else if (!/^https?:\/\//i.test(form.media_url.trim())) {
        errors.media_url = 'Informe uma URL pública válida (http/https)'
      }
      break
    case 'poll': {
      if (!form.poll_question?.trim()) errors.poll_question = 'A pergunta é obrigatória'
      const opts = (form.poll_options || []).map((o) => o.trim()).filter(Boolean)
      if (opts.length < 2) errors.poll_options = 'A enquete precisa de no mínimo 2 opções'
      break
    }
    default:
      errors.message_type = 'Selecione um tipo de mensagem'
  }

  return errors
}

export const hasErrors = (errors) => Object.keys(errors).length > 0
