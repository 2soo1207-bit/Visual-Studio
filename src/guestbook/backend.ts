import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { PAGE_SIZE, parseEntry, validateDraft, type GuestbookBackend, type GuestbookEntry, type GuestbookDraft } from './model.ts'

const TABLE = 'guestbook_entries'
const COLUMNS = 'id,name,message,created_at'

export function createGuestbookBackend(url: string, key: string): GuestbookBackend {
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 3 } },
  })
  return backendFromClient(client)
}

export function backendFromClient(client: SupabaseClient): GuestbookBackend {
  return {
    async list(before, signal) {
      let query = client.from(TABLE).select(COLUMNS)
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE + 1)
      if (before) {
        // Strictly validated ISO timestamp and UUID make the filter safe. Preserve
        // Postgres microseconds: Date.toISOString() would truncate the cursor.
        const cursor = parseEntry(before)
        if (!cursor) throw new Error('잘못된 방명록 위치입니다.')
        const date = cursor.created_at
        query = query.or(`created_at.lt.${date},and(created_at.eq.${date},id.lt.${cursor.id})`)
      }
      const { data, error } = await query.abortSignal(signal ?? AbortSignal.timeout(12000))
      if (error) throw error
      const entries = (data ?? []).map(parseEntry).filter((entry): entry is GuestbookEntry => !!entry)
      return { entries: entries.slice(0, PAGE_SIZE), hasMore: entries.length > PAGE_SIZE }
    },
    async save(id: string, input: GuestbookDraft) {
      const draft = validateDraft(input)
      const { data, error } = await client.from(TABLE).insert({ id, ...draft })
        .select(COLUMNS).abortSignal(AbortSignal.timeout(12000)).single()
      // A timed-out response may still have committed. Retrying the same draft ID
      // retrieves that row instead of creating another post-it.
      if (error?.code === '23505') {
        const result = await client.from(TABLE).select(COLUMNS).eq('id', id)
          .abortSignal(AbortSignal.timeout(12000)).single()
        if (result.error) throw result.error
        const existing = parseEntry(result.data)
        if (existing && existing.name === draft.name && existing.message === draft.message) return existing
        throw new Error('이 방명록을 확인할 수 없습니다. 페이지를 새로고침해 주세요.')
      }
      if (error) throw error
      const entry = parseEntry(data)
      if (!entry) throw new Error('저장 결과를 확인할 수 없습니다. 다시 시도해 주세요.')
      return entry
    },
    subscribe(onEntry, onState) {
      onState('connecting')
      const channel = client.channel(`guestbook-${crypto.randomUUID()}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLE }, payload => {
          const entry = parseEntry(payload.new)
          if (entry) onEntry(entry)
        })
        .subscribe(status => onState(status === 'SUBSCRIBED' ? 'live' :
          status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED' ? 'offline' : 'connecting'))
      return () => { void client.removeChannel(channel) }
    },
  }
}
