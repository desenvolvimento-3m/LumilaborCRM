import { format, formatDistanceToNow, isToday, isThisWeek, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import { TIMEZONE } from './constants'

// Converte um valor de <input type="datetime-local"> (interpretado no fuso
// America/Sao_Paulo) para um ISO string com timezone, pronto para o banco.
export function localInputToISO(localValue, timezone = TIMEZONE) {
  if (!localValue) return null
  // localValue ex: "2026-06-10T09:00"
  const utcDate = fromZonedTime(localValue, timezone)
  return utcDate.toISOString()
}

// Converte um ISO do banco para o formato aceito por <input type="datetime-local">
// já no fuso de exibição.
export function isoToLocalInput(iso, timezone = TIMEZONE) {
  if (!iso) return ''
  const zoned = toZonedTime(parseISO(iso), timezone)
  return format(zoned, "yyyy-MM-dd'T'HH:mm")
}

function asDate(value) {
  if (!value) return null
  return typeof value === 'string' ? parseISO(value) : value
}

// Data e hora completas localizadas
export function fmtDateTime(iso) {
  const d = asDate(iso)
  if (!d) return '—'
  return format(toZonedTime(d, TIMEZONE), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
}

export function fmtDate(iso) {
  const d = asDate(iso)
  if (!d) return '—'
  return format(toZonedTime(d, TIMEZONE), 'dd/MM/yyyy', { locale: ptBR })
}

export function fmtTime(iso) {
  const d = asDate(iso)
  if (!d) return '—'
  return format(toZonedTime(d, TIMEZONE), 'HH:mm', { locale: ptBR })
}

export function fmtRelative(iso) {
  const d = asDate(iso)
  if (!d) return '—'
  return formatDistanceToNow(d, { locale: ptBR, addSuffix: true })
}

export function isDateToday(iso) {
  const d = asDate(iso)
  return d ? isToday(toZonedTime(d, TIMEZONE)) : false
}

export function isDateThisWeek(iso) {
  const d = asDate(iso)
  return d ? isThisWeek(toZonedTime(d, TIMEZONE), { weekStartsOn: 1 }) : false
}

// yyyy-MM-dd no fuso de exibição — usado como chave de dia no calendário
export function dayKey(iso) {
  const d = asDate(iso)
  if (!d) return ''
  return format(toZonedTime(d, TIMEZONE), 'yyyy-MM-dd')
}
