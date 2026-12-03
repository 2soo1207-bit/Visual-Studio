import assert from 'node:assert/strict'
import { validateDraft, parseEntry, parseConfig, mergeEntries, noteStyle, PAGE_SIZE } from '../src/guestbook/model.ts'
import { createGuestbookBackend, backendFromClient } from '../src/guestbook/backend.ts'

const row = (i, date = '2026-12-03T10:00:00.000Z') => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  name: '방문자', message: '안녕하세요!\n또 방문할게요.', created_at: date,
})
assert.deepEqual(validateDraft({ name: '  수연 ', message: ' 안녕\n반가워! ' }), { name: '수연', message: '안녕\n반가워!' })
for (const draft of [{ name: ' \n ', message: 'test' }, { name: 'name', message: '\t\n' },
  { name: 'x'.repeat(31), message: 'test' }, { name: 'name', message: 'x'.repeat(501) }])
  assert.throws(() => validateDraft(draft))
assert(parseEntry(row(1)))
assert.equal(parseEntry({ ...row(1), created_at: 'invalid' }), undefined)
assert.equal(parseEntry({ ...row(1), id: 'x),id.gt.0' }), undefined)
assert.equal(parseEntry({ ...row(1), message: 123 }), undefined)
assert.equal(parseEntry({ ...row(1), message: 'x'.repeat(501) }), undefined)
assert.equal(parseEntry({ ...row(1), created_at: '2026-12-03),id.gt.0' }), undefined)
const html = { ...row(2), message: '<img src=x onerror=alert(1)>' }
assert.equal(parseEntry(html).message, html.message, 'plain text is preserved; the view renders using textContent')
console.log('PASS trimmed/length-limited drafts, untrusted row/cursor validation and plain-text content')

const merged = mergeEntries([row(1), row(2)], [row(2), row(3, '2026-12-03T11:00:00Z')])
assert.deepEqual(merged.map(x => x.id), [row(3).id, row(2).id, row(1).id])
assert.deepEqual(mergeEntries([], [row(5, '2026-12-03T10:00:00.123456+00:00'), row(6, '2026-12-03T10:00:00.123123+00:00')]).map(x => x.id), [row(5).id, row(6).id])
assert.equal(mergeEntries(merged, [row(3)]).length, 3, 'save response and Realtime must not duplicate a note')
assert.deepEqual(noteStyle(row(1).id), noteStyle(row(1).id))
assert.equal(parseConfig(undefined, undefined), undefined)
const jwt = role => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.signature`
assert(parseConfig('https://project.supabase.co/', 'sb_publishable_example_browser_key'))
assert(parseConfig('https://project.supabase.co', jwt('anon')))
assert.equal(parseConfig('https://project.supabase.co', jwt('service_role')), undefined)
assert.equal(parseConfig('https://project.supabase.co', 'sb_secret_forbidden'), undefined)
assert.equal(parseConfig('http://project.supabase.co', jwt('anon')), undefined)
assert.equal(parseConfig('https://user:password@project.supabase.co', jwt('anon')), undefined)
console.log('PASS stable ordering, save/Realtime deduplication and rejection of privileged keys')

const originalFetch = globalThis.fetch
const calls = []
let response
globalThis.fetch = async (input, options) => {
  calls.push({ url: new URL(String(input)), ...options })
  return response()
}
try {
  const backend = createGuestbookBackend('https://guestbook-test.supabase.co', 'sb_publishable_example_browser_key')
  response = () => Response.json(Array.from({ length: PAGE_SIZE + 1 }, (_, i) => row(PAGE_SIZE + 1 - i)))
  const page = await backend.list()
  assert.equal(page.entries.length, PAGE_SIZE)
  assert(page.hasMore)
  assert.equal(calls[0].url.pathname, '/rest/v1/guestbook_entries')
  assert.equal(calls[0].url.searchParams.get('order'), 'created_at.desc,id.desc')
  await backend.list(row(3))
  assert(calls.at(-1).url.searchParams.get('or').includes('id.lt.' + row(3).id))
  await backend.list(row(3, '2026-12-03T10:00:00.123456+00:00'))
  assert(calls.at(-1).url.searchParams.get('or').includes('created_at.eq.2026-12-03T10:00:00.123456+00:00'), 'cursor keeps database microseconds')
  await assert.rejects(() => backend.list({ ...row(3), id: 'bad-filter' }))
  console.log('PASS real Supabase SDK REST contract, newest-first pagination and safe compound cursor')

  response = () => Response.json(row(7), { status: 201 })
  const saved = await backend.save(row(7).id, { name: ' 방문자 ', message: ' 반가워요 ' })
  assert.equal(saved.id, row(7).id)
  assert.deepEqual(JSON.parse(calls.at(-1).body), { id: row(7).id, name: '방문자', message: '반가워요' })
  assert(!calls.at(-1).body.includes('created_at'), 'the server supplies timestamps')
  const duplicate = { ...row(7), message: '반가워요' }
  response = () => calls.at(-1).method === 'POST'
    ? Response.json({ code: '23505', message: 'duplicate' }, { status: 409 })
    : Response.json(duplicate)
  const retried = await backend.save(row(7).id, { name: '방문자', message: '반가워요' })
  assert.equal(retried.id, row(7).id)
  assert.equal(calls.at(-1).url.searchParams.get('id'), `eq.${row(7).id}`)
  response = () => Response.json({ code: '42501', message: 'permission denied' }, { status: 403 })
  await assert.rejects(() => backend.save(row(8).id, { name: '방문자', message: '안녕' }))
  console.log('PASS validated inserts, server timestamps, idempotent retry and surfaced permission failure')
} finally { globalThis.fetch = originalFetch }

let payloadCallback, stateCallback, removed = false, delivered = [], states = []
const channel = {
  on(event, filter, callback) {
    assert.equal(event, 'postgres_changes')
    assert.deepEqual(filter, { event: 'INSERT', schema: 'public', table: 'guestbook_entries' })
    payloadCallback = callback
    return this
  },
  subscribe(callback) { stateCallback = callback; return this },
}
const realtimeBackend = backendFromClient({ channel: () => channel, removeChannel: async value => { assert.equal(value, channel); removed = true } })
const stop = realtimeBackend.subscribe(value => delivered.push(value), state => states.push(state))
stateCallback('SUBSCRIBED')
payloadCallback({ new: row(9) })
payloadCallback({ new: { id: 'bad' } })
stateCallback('TIMED_OUT')
assert.equal(delivered.length, 1)
assert.deepEqual(states, ['connecting', 'live', 'offline'])
stop()
assert(removed)
console.log('PASS validated Realtime INSERTs, connection state and channel cleanup')
