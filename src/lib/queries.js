import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

/* ----------------------------- GRUPOS ----------------------------- */

export async function listGroups({ onlyActive = false } = {}) {
  const accountId = await getAccountId()
  let q = supabase.from('groups').select('*').eq('account_id', accountId).order('name')
  if (onlyActive) q = q.eq('active', true)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function createGroup(payload) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('groups')
    .insert({
      account_id,
      name: payload.name,
      whatsapp_id: payload.whatsapp_id,
      description: payload.description || null,
      active: payload.active ?? true,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateGroup(id, payload) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('groups')
    .update({
      name: payload.name,
      whatsapp_id: payload.whatsapp_id,
      description: payload.description || null,
      active: payload.active,
    })
    .eq('id', id)
    .eq('account_id', account_id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function setGroupActive(id, active) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('groups').update({ active }).eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

export async function deleteGroup(id) {
  const account_id = await getAccountId()
  const { error } = await supabase.from('groups').delete().eq('id', id).eq('account_id', account_id)
  if (error) throw error
}

// Quantas tasks pendentes estão vinculadas a um grupo (para avisar antes de desativar)
export async function countPendingTasksForGroup(groupId) {
  const { count, error } = await supabase
    .from('task_groups')
    .select('task_id', { count: 'exact', head: true })
    .eq('group_id', groupId)
    .eq('status', 'pending')
  if (error) throw error
  return count || 0
}

// Histórico de tasks enviadas para um grupo específico
export async function listTasksForGroup(groupId) {
  const { data, error } = await supabase
    .from('task_groups')
    .select(
      `status, sent_at, error_message,
       tasks ( id, scheduled_at, message_type, content, status )`
    )
    .eq('group_id', groupId)
    .order('tasks(scheduled_at)', { ascending: false })
  if (error) throw error
  return data
}

/* ----------------------------- TASKS ----------------------------- */

export async function listTasks() {
  const accountId = await getAccountId()
  const { data, error } = await supabase
    .from('tasks_with_groups')
    .select('*')
    .eq('account_id', accountId)
    .order('scheduled_at', { ascending: false })
  if (error) throw error
  return data
}

export async function listUpcomingTasks() {
  const accountId = await getAccountId()
  const { data, error } = await supabase
    .from('upcoming_tasks')
    .select('*')
    .eq('account_id', accountId)
    .order('scheduled_at', { ascending: true })
  if (error) throw error
  return data
}

// Grupos individuais de uma task (com status por grupo)
export async function listTaskGroups(taskId) {
  const { data, error } = await supabase
    .from('task_groups')
    .select(`status, sent_at, error_message, groups ( id, name, whatsapp_id )`)
    .eq('task_id', taskId)
  if (error) throw error
  return data
}

// Monta apenas os campos relevantes ao tipo de mensagem, evitando enviar
// dados que violem as constraints CHECK do banco.
function buildTaskPayload(form) {
  const base = {
    scheduled_at: form.send_mode === 'manual' ? null : form.scheduled_at,
    message_type: form.message_type,
    send_mode: form.send_mode || 'scheduled',
    evolution_instance_id: form.evolution_instance_id || null,
  }
  switch (form.message_type) {
    case 'text':
      return { ...base, content: form.content?.trim() }
    case 'image':
    case 'video':
      return {
        ...base,
        media_url: form.media_url?.trim(),
        content: form.content?.trim() || null,
      }
    case 'audio':
      return { ...base, media_url: form.media_url?.trim() }
    case 'document':
      return {
        ...base,
        media_url: form.media_url?.trim(),
        media_filename: form.media_filename?.trim() || null,
        content: form.content?.trim() || null,
      }
    case 'poll':
      return {
        ...base,
        poll_question: form.poll_question?.trim(),
        poll_options: (form.poll_options || []).map((o) => o.trim()).filter(Boolean),
        poll_multiple: !!form.poll_multiple,
      }
    default:
      return base
  }
}

// Cria a task e vincula aos grupos selecionados (em task_groups)
export async function createTask(form, groupIds) {
  const account_id = await getAccountId()
  const payload = { ...buildTaskPayload(form), account_id }
  const { data: task, error } = await supabase
    .from('tasks')
    .insert(payload)
    .select()
    .single()
  if (error) throw error

  if (groupIds?.length) {
    const rows = groupIds.map((group_id) => ({ task_id: task.id, group_id }))
    const { error: tgError } = await supabase.from('task_groups').insert(rows)
    if (tgError) {
      // rollback: a task ficaria órfã sem grupos — remove para manter consistência
      await supabase.from('tasks').delete().eq('id', task.id)
      throw tgError
    }
  }
  return task
}

// Atualiza uma task pendente. Reescreve também os vínculos de grupos.
export async function updateTask(taskId, form, groupIds) {
  const account_id = await getAccountId()
  const payload = buildTaskPayload(form)
  const { error } = await supabase.from('tasks').update(payload).eq('id', taskId).eq('account_id', account_id)
  if (error) throw error

  if (groupIds) {
    // estratégia simples: limpa e recria os vínculos
    const { error: delErr } = await supabase
      .from('task_groups')
      .delete()
      .eq('task_id', taskId)
    if (delErr) throw delErr

    if (groupIds.length) {
      const rows = groupIds.map((group_id) => ({ task_id: taskId, group_id }))
      const { error: insErr } = await supabase.from('task_groups').insert(rows)
      if (insErr) throw insErr
    }
  }
}

export async function setTaskStatus(taskId, status, extra = {}) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('tasks')
    .update({ status, ...extra })
    .eq('id', taskId)
    .eq('account_id', account_id)
  if (error) throw error
}

// Transição atômica pending → sending. Retorna true apenas se a task estava
// realmente em 'pending' e foi "claimed" com sucesso. Qualquer chamada
// concorrente (segunda aba, duplo clique, etc.) receberá false e deve abortar.
export async function claimTaskForSending(taskId) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('tasks')
    .update({ status: 'sending' })
    .eq('id', taskId)
    .eq('status', 'pending')
    .eq('account_id', account_id)
    .select('id')
  if (error) throw error
  return (data?.length ?? 0) > 0
}

// Reenviar uma task que falhou: volta para pending e zera os erros, inclusive
// nos vínculos de grupo que falharam.
export async function retryTask(taskId) {
  const account_id = await getAccountId()
  const { error } = await supabase
    .from('tasks')
    .update({ status: 'pending', error_message: null })
    .eq('id', taskId)
    .eq('account_id', account_id)
  if (error) throw error

  const { error: tgErr } = await supabase
    .from('task_groups')
    .update({ status: 'pending', error_message: null, sent_at: null })
    .eq('task_id', taskId)
    .neq('status', 'sent')
  if (tgErr) throw tgErr
}

export async function deleteTask(taskId) {
  // task_groups são removidos automaticamente via CASCADE
  const account_id = await getAccountId()
  const { error } = await supabase.from('tasks').delete().eq('id', taskId).eq('account_id', account_id)
  if (error) throw error
}

// Atualiza o status de um vínculo task_group específico (para envio manual).
// O filtro .eq('status', 'pending') é intencional: impede sobrescrever um
// grupo já marcado como 'sent' em caso de chamadas concorrentes (idempotência).
// Verifica ownership da task antes de atualizar.
export async function updateTaskGroupStatus(taskId, groupId, status, extra = {}) {
  const account_id = await getAccountId()
  // Verify the parent task belongs to the current user
  const { data: task, error: tErr } = await supabase
    .from('tasks')
    .select('id')
    .eq('id', taskId)
    .eq('account_id', account_id)
    .maybeSingle()
  if (tErr) throw tErr
  if (!task) throw new Error('Task não encontrada ou sem permissão.')

  const { error } = await supabase
    .from('task_groups')
    .update({ status, ...extra })
    .eq('task_id', taskId)
    .eq('group_id', groupId)
    .eq('status', 'pending')
  if (error) throw error
}
