export const NAME_LIMIT = 30
export const MESSAGE_LIMIT = 500
export const PAGE_SIZE = 30

export interface GuestbookEntry {
  id: string
  name: string
  message: string
  created_at: string
}
export interface GuestbookDraft { name: string; message: string }
export interface GuestbookPage { entries: GuestbookEntry[]; hasMore: boolean }
export type ConnectionState = 'connecting' | 'live' | 'offline'
export interface GuestbookBackend {
  list(before?: GuestbookEntry, signal?: AbortSignal): Promise<GuestbookPage>
  save(id: string, draft: GuestbookDraft): Promise<GuestbookEntry>
  subscribe(onEntry: (entry: GuestbookEntry) => void, onState: (state: ConnectionState) => void): () => void
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/

export function validateDraft(draft: GuestbookDraft): GuestbookDraft {
  const name = draft.name.trim(), message = draft.message.trim()
  if (!name || !message) throw new Error('이름과 하고 싶은 말을 모두 입력해 주세요.')
  if (name.length > NAME_LIMIT) throw new Error(`이름은 ${NAME_LIMIT}자 이내로 입력해 주세요.`)
  if (message.length > MESSAGE_LIMIT) throw new Error(`내용은 ${MESSAGE_LIMIT}자 이내로 입력해 주세요.`)
  return { name, message }
}

/** Treat database and Realtime payloads as untrusted input. */
export function parseEntry(value: unknown): GuestbookEntry | undefined {
  if (!value || typeof value !== 'object') return
  const row = value as Record<string, unknown>
  if (typeof row.id !== 'string' || !uuid.test(row.id) || typeof row.name !== 'string' ||
      typeof row.message !== 'string' || typeof row.created_at !== 'string') return
  if (!row.name.trim() || Array.from(row.name).length > NAME_LIMIT || !row.message.trim() || Array.from(row.message).length > MESSAGE_LIMIT ||
      !timestamp.test(row.created_at) || !Number.isFinite(Date.parse(row.created_at))) return
  return { id: row.id, name: row.name, message: row.message, created_at: row.created_at }
}

export function mergeEntries(existing: GuestbookEntry[], incoming: GuestbookEntry[]): GuestbookEntry[] {
  const entries = new Map(existing.map(entry => [entry.id, entry]))
  for (const entry of incoming) entries.set(entry.id, entry)
  const submillisecond = (date: string) => Number((date.match(/\.(\d+)/)?.[1] ?? '').padEnd(6, '0').slice(3, 6))
  return [...entries.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) ||
    submillisecond(b.created_at) - submillisecond(a.created_at) || b.id.localeCompare(a.id))
}

export function noteStyle(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return { color: hash % 5, rotation: ((hash % 9) - 4) * .4 }
}

/** Only browser-safe keys are accepted. Never embed a service_role/secret key. */
export function parseConfig(urlValue: string | undefined, keyValue: string | undefined) {
  const url = urlValue?.trim(), key = keyValue?.trim()
  if (!url || !key || url.includes('YOUR_') || key.includes('YOUR_')) return undefined
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash ||
        !['', '/'].includes(parsed.pathname)) return undefined
    let safe = key.startsWith('sb_publishable_') && key.length > 20
    if (key.startsWith('eyJ')) {
      const segment = key.split('.')[1]
      const payload = JSON.parse(atob(segment.replace(/-/g, '+').replace(/_/g, '/')))
      safe = payload.role === 'anon'
    }
    if (!safe) return undefined
    return { url: parsed.origin, key }
  } catch { return undefined }
}
