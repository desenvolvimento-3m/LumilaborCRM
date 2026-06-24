import { supabase } from './supabase'

async function getAccountId() {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

/* ── Instance CRUD (Supabase) ──────────────────────────────── */

export async function getInstances() {
  const { data, error } = await supabase
    .from('evolution_instances')
    .select('id, name, instance, base_url, api_key, created_at')
    .order('created_at')
  if (error) throw error
  // Normalize base_url → baseUrl for backward compat with callers
  return (data || []).map(normalizeInst)
}

export async function getInstanceById(id) {
  const { data, error } = await supabase
    .from('evolution_instances')
    .select('id, name, instance, base_url, api_key, created_at')
    .eq('id', id)
    .single()
  if (error) return null
  return normalizeInst(data)
}

export async function addInstance(form) {
  const account_id = await getAccountId()
  const { data, error } = await supabase
    .from('evolution_instances')
    .insert({
      account_id,
      name: form.name,
      instance: form.instance,
      base_url: form.baseUrl,
      api_key: form.apiKey,
    })
    .select()
    .single()
  if (error) throw error
  return normalizeInst(data)
}

export async function updateInstance(id, form) {
  const { error } = await supabase
    .from('evolution_instances')
    .update({
      name: form.name,
      instance: form.instance,
      base_url: form.baseUrl,
      api_key: form.apiKey,
    })
    .eq('id', id)
  if (error) throw error
}

export async function deleteInstance(id) {
  const { error } = await supabase.from('evolution_instances').delete().eq('id', id)
  if (error) throw error
}

export async function hasInstances() {
  const { count } = await supabase
    .from('evolution_instances')
    .select('id', { count: 'exact', head: true })
  return (count || 0) > 0
}

/** Migrate old localStorage entries to Supabase on first use */
export async function migrateFromLocalStorage() {
  const STORAGE_KEY = 'evolution_instances'
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const items = JSON.parse(raw)
    if (!Array.isArray(items) || items.length === 0) return
    for (const item of items) {
      await addInstance({
        name: item.name,
        instance: item.instance,
        baseUrl: item.baseUrl,
        apiKey: item.apiKey,
      }).catch(() => {}) // skip dupes / errors
    }
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // silently ignore migration errors
  }
}

/* ── Internal helpers ────────────────────────────────────────── */

/** Validate that a URL uses http/https protocol */
function validateUrl(url) {
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('URL deve usar protocolo http:// ou https://')
    }
    return parsed.href
  } catch (e) {
    if (e.message.includes('protocolo')) throw e
    throw new Error('URL inválida. Verifique o formato (ex: https://api.exemplo.com)')
  }
}

/** DB uses snake_case; callers expect camelCase fields */
function normalizeInst(row) {
  return {
    id: row.id,
    name: row.name,
    instance: row.instance,
    baseUrl: row.base_url,
    apiKey: row.api_key,
    created_at: row.created_at,
  }
}

function getHeaders(inst) {
  return { 'Content-Type': 'application/json', apikey: inst.apiKey }
}

function baseUrl(inst) {
  return validateUrl(inst.baseUrl).replace(/\/$/, '')
}

async function apiFetch(url, opts = {}) {
  let res
  try {
    res = await fetch(url, opts)
  } catch (e) {
    throw new Error(
      `Não foi possível conectar. Verifique a URL e se a API permite requisições do navegador (CORS). Detalhe: ${e.message}`
    )
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Evolution API ${res.status}: ${text || res.statusText}`)
  }
  return res.json()
}

/* ── Create instance via API ─────────────────────────────────── */

export async function createRemoteInstance({ baseUrl: rawUrl, apiKey, instanceName }) {
  const base = validateUrl(rawUrl).replace(/\/$/, '')
  const url = `${base}/instance/create`
  return apiFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: apiKey },
    body: JSON.stringify({
      instanceName,
      integration: 'WHATSAPP-BAILEYS',
      qrcode: true,
    }),
  })
}

/* ── Connection state check ──────────────────────────────────── */

export async function checkConnectionState({ baseUrl: rawUrl, apiKey, instanceName }) {
  const base = validateUrl(rawUrl).replace(/\/$/, '')
  const url = `${base}/instance/connectionState/${instanceName}`
  return apiFetch(url, {
    headers: { 'Content-Type': 'application/json', apikey: apiKey },
  })
}

/* ── Group fetch ─────────────────────────────────────────────── */

export async function fetchEvolutionGroups(instanceId) {
  const inst = await getInstanceById(instanceId)
  if (!inst) throw new Error('Instância não encontrada. Verifique as Configurações.')

  const url = `${baseUrl(inst)}/group/fetchAllGroups/${inst.instance}?getParticipants=false`
  const data = await apiFetch(url, { headers: getHeaders(inst) })
  return Array.isArray(data) ? data : []
}

/* ── Test connection ─────────────────────────────────────────── */

export async function testConnection(inst) {
  const url = `${baseUrl(inst)}/group/fetchAllGroups/${inst.instance}?getParticipants=false`
  const data = await apiFetch(url, { headers: getHeaders(inst) })
  return Array.isArray(data) ? data.length : 0
}

/* ── Send message ────────────────────────────────────────────── */

const MIME_MAP = {
  image: 'image/jpeg',
  video: 'video/mp4',
  audio: 'audio/mpeg',
  document: 'application/octet-stream',
}

export async function sendMessage(instanceId, groupJid, task) {
  const inst = await getInstanceById(instanceId)
  if (!inst) throw new Error('Instância Evolution não encontrada. Verifique as Configurações.')

  const base = baseUrl(inst)
  const headers = getHeaders(inst)

  let url, body

  switch (task.message_type) {
    case 'text':
      url = `${base}/message/sendText/${inst.instance}`
      body = { number: groupJid, text: task.content }
      break

    case 'image':
    case 'video':
    case 'audio':
    case 'document':
      url = `${base}/message/sendMedia/${inst.instance}`
      body = {
        number: groupJid,
        mediatype: task.message_type,
        mimetype: MIME_MAP[task.message_type],
        media: task.media_url,
        ...(task.content ? { caption: task.content } : {}),
        ...(task.media_filename ? { fileName: task.media_filename } : {}),
      }
      break

    case 'poll':
      url = `${base}/message/sendPoll/${inst.instance}`
      body = {
        number: groupJid,
        name: task.poll_question,
        selectableCount: task.poll_multiple ? task.poll_options.length : 1,
        values: task.poll_options,
      }
      break

    default:
      throw new Error(`Tipo de mensagem '${task.message_type}' não suportado para envio direto.`)
  }

  return apiFetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
}
