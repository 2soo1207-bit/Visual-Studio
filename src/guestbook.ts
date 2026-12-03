import './guestbook/style.css'
import { MESSAGE_LIMIT, mergeEntries, noteStyle, parseConfig, validateDraft,
  type GuestbookBackend, type GuestbookEntry, type ConnectionState } from './guestbook/model.ts'

type BackendFactory = () => Promise<GuestbookBackend | undefined>
async function configuredBackend() {
  const config = parseConfig(import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)
  if (!config) return undefined
  const { createGuestbookBackend } = await import('./guestbook/backend.ts')
  return createGuestbookBackend(config.url, config.key)
}

export function createGuestbookRoom(root: HTMLElement, factory: BackendFactory = configuredBackend) {
  root.innerHTML = `
    <header class="gb-header">
      <a class="gb-brand" href="#guestbook" aria-label="방명록 처음으로"><span aria-hidden="true">✳</span> NIGHT CANVAS</a>
      <a class="gb-home" href="#night">밤하늘 보기</a>
    </header>
    <div class="gb-content">
      <div class="gb-heading"><div><p class="gb-eyebrow">GUESTBOOK</p><h1 tabindex="-1">방명록<span aria-hidden="true">.</span></h1></div>
        <p class="gb-connection" role="status">연결 준비 중</p>
      </div>
      <div class="gb-workspace">
        <aside class="gb-compose"><form class="gb-form">
          <h2>메모 남기기</h2>
          <label for="gb-name">이름</label>
          <input id="gb-name" name="name" autocomplete="nickname" maxlength="30" placeholder="어떤 이름으로 남길까요?" required disabled>
          <div class="gb-message-label"><label for="gb-message">하고 싶은 말</label><span class="gb-counter">0 / 500</span></div>
          <textarea id="gb-message" name="message" maxlength="500" rows="7" placeholder="이곳에 한 장 남겨 주세요." required disabled aria-describedby="gb-privacy gb-form-status"></textarea>
          <p id="gb-privacy" class="gb-privacy">남긴 이름과 내용은 모든 방문자에게 공개됩니다.</p>
          <button class="gb-submit" type="submit" disabled>작성하기</button>
          <p id="gb-form-status" class="gb-form-status" role="status" aria-live="polite"></p>
        </form></aside>
        <section class="gb-board" aria-label="방문자들의 방명록">
          <div class="gb-board-header"><h2>남겨진 메모</h2><span class="gb-count"></span><button class="gb-refresh" type="button" disabled>새로고침</button></div>
          <p class="gb-list-status" role="status">방명록을 불러오고 있습니다.</p>
          <div class="gb-notes" role="list"></div>
          <button class="gb-more" type="button" hidden>이전 메모 더 보기</button>
        </section>
      </div>
    </div>`
  const form = root.querySelector<HTMLFormElement>('.gb-form')!
  const name = root.querySelector<HTMLInputElement>('#gb-name')!
  const message = root.querySelector<HTMLTextAreaElement>('#gb-message')!
  const submit = root.querySelector<HTMLButtonElement>('.gb-submit')!
  const formStatus = root.querySelector<HTMLElement>('.gb-form-status')!
  const listStatus = root.querySelector<HTMLElement>('.gb-list-status')!
  const connection = root.querySelector<HTMLElement>('.gb-connection')!
  const notes = root.querySelector<HTMLElement>('.gb-notes')!
  const more = root.querySelector<HTMLButtonElement>('.gb-more')!
  const refresh = root.querySelector<HTMLButtonElement>('.gb-refresh')!
  const cards = new Map<string, HTMLElement>()
  let backend: GuestbookBackend | undefined
  let backendPromise: Promise<GuestbookBackend | undefined> | undefined
  let entries: GuestbookEntry[] = []
  let cursor: GuestbookEntry | undefined
  let loaded = false, hasMore = false, active = false, saving = false, loading = false
  let generation = 0
  let connectionState: ConnectionState = 'connecting'
  let unsubscribe: (() => void) | undefined
  let poll: ReturnType<typeof setInterval> | undefined
  let request: AbortController | undefined
  let pendingDraft: { id: string; name: string; message: string } | undefined
  let refreshAfterLoad = false

  function setFormEnabled() {
    for (const control of [name, message, submit]) control.disabled = !backend || saving
    submit.textContent = saving ? '붙이는 중…' : '작성하기'
  }
  function setConnection(state: ConnectionState) {
    connectionState = state
    connection.dataset.state = state
    connection.textContent = state === 'live' ? '실시간으로 연결됨' : state === 'offline' ? '주기적으로 확인 중' : '연결 중'
  }
  function render(incoming: GuestbookEntry[] = [], animate = false) {
    const existingIds = new Set(entries.map(entry => entry.id))
    entries = mergeEntries(entries, incoming)
    for (const entry of entries) {
      let card = cards.get(entry.id)
      if (!card) {
        card = document.createElement('article')
        card.className = 'gb-note'
        card.setAttribute('role', 'listitem')
        const style = noteStyle(entry.id)
        card.dataset.color = String(style.color)
        card.style.setProperty('--note-angle', `${style.rotation}deg`)
        const body = document.createElement('p')
        body.className = 'gb-note-message'
        body.textContent = entry.message
        const footer = document.createElement('footer')
        const author = document.createElement('strong')
        author.textContent = entry.name
        const date = document.createElement('time')
        date.dateTime = entry.created_at
        date.textContent = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(entry.created_at))
        date.title = new Date(entry.created_at).toLocaleString('ko-KR')
        footer.append(author, date)
        card.append(body, footer)
        if (animate && !existingIds.has(entry.id)) card.classList.add('gb-note-new')
        card.addEventListener('animationend', () => card!.classList.remove('gb-note-new'), { once: true })
        cards.set(entry.id, card)
      }
      notes.append(card)
    }
    root.querySelector<HTMLElement>('.gb-count')!.textContent = entries.length ? `${entries.length}${hasMore ? '+' : ''}장` : ''
    more.hidden = !hasMore
    listStatus.textContent = entries.length ? '' : '아직 메모가 없어요. 첫 번째 방명록을 남겨 주세요.'
    listStatus.hidden = !!entries.length
  }

  async function load(older = false) {
    if (!backend || !active || document.hidden) return
    if (loading) { if (!older) refreshAfterLoad = true; return }
    const current = generation
    loading = true
    refresh.disabled = true
    more.disabled = true
    if (older) more.textContent = '불러오는 중…'
    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
      const page = await backend.list(older ? cursor : undefined, controller.signal)
      if (current !== generation || !active) return
      // A long disconnect may leave more than one page of new notes. Restart
      // pagination at the new boundary only if the pages no longer overlap.
      const overlaps = page.entries.some(entry => entries.some(existing => existing.id === entry.id))
      if (older || !loaded || !cursor || (page.hasMore && !overlaps)) {
        cursor = page.entries.at(-1) ?? cursor
        hasMore = page.hasMore
      }
      const animate = loaded
      loaded = true
      render(page.entries, animate)
    } catch {
      if (current !== generation || !active) return
      listStatus.hidden = false
      listStatus.textContent = '메모를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.'
    } finally {
      clearTimeout(timeout)
      if (current === generation) {
        loading = false
        request = undefined
        refresh.disabled = !backend
        more.disabled = false
        more.textContent = '이전 메모 더 보기'
        if (refreshAfterLoad) { refreshAfterLoad = false; void load() }
      }
    }
  }

  function stopLive() {
    generation++
    unsubscribe?.()
    unsubscribe = undefined
    if (poll) clearInterval(poll)
    poll = undefined
    request?.abort()
    request = undefined
    loading = false
    refreshAfterLoad = false
  }
  function startLive() {
    if (!backend || unsubscribe || !active || document.hidden) return
    const current = generation
    unsubscribe = backend.subscribe(entry => {
      if (active && current === generation) render([entry], true)
    }, state => {
      if (!active || current !== generation) return
      setConnection(state)
      // Refetch after subscribing/reconnecting to close the initial fetch gap.
      if (state === 'live') void load()
    })
    // Recovery for disconnects, disabled Realtime and browser sleep. Never polls
    // while another example is active or the page is hidden.
    poll = setInterval(() => { void load() }, 15000)
    void load()
  }

  message.addEventListener('input', () => {
    root.querySelector<HTMLElement>('.gb-counter')!.textContent = `${message.value.length} / ${MESSAGE_LIMIT}`
  })
  refresh.addEventListener('click', () => { void load() })
  more.addEventListener('click', () => { void load(true) })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (!backend || saving || !active) return
    try {
      const draft = validateDraft({ name: name.value, message: message.value })
      if (!pendingDraft || pendingDraft.name !== draft.name || pendingDraft.message !== draft.message)
        pendingDraft = { id: crypto.randomUUID(), ...draft }
      saving = true
      setFormEnabled()
      formStatus.dataset.error = 'false'
      formStatus.textContent = '메모를 저장하고 있습니다.'
      const entry = await backend.save(pendingDraft.id, draft)
      pendingDraft = undefined
      message.value = ''
      message.dispatchEvent(new Event('input'))
      formStatus.textContent = '메모를 붙였습니다.'
      if (active) render([entry], true)
      else entries = mergeEntries(entries, [entry])
    } catch (error) {
      formStatus.dataset.error = 'true'
      formStatus.textContent = !saving && error instanceof Error ? error.message :
        '저장을 확인하지 못했습니다. 내용은 남겨 두었으니 다시 작성하기를 눌러 주세요.'
    } finally {
      saving = false
      setFormEnabled()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (!active) return
    if (document.hidden) stopLive()
    else { setConnection(connectionState); startLive() }
  })

  return {
    async activate() {
      active = true
      const current = ++generation
      root.querySelector<HTMLElement>('h1')!.focus({ preventScroll: true })
      try {
        backendPromise ??= factory().catch(error => { backendPromise = undefined; throw error })
        backend = await backendPromise
        if (!active || current !== generation) return
        if (!backend) {
          connection.textContent = '연결 준비 중'
          listStatus.hidden = false
          listStatus.textContent = '방명록 연결을 준비 중입니다. 잠시 후 다시 방문해 주세요.'
          return
        }
        setFormEnabled()
        refresh.disabled = false
        startLive()
      } catch {
        if (!active || current !== generation) return
        listStatus.textContent = '방명록에 연결하지 못했습니다. 페이지를 새로고침해 주세요.'
      }
    },
    deactivate() { active = false; stopLive() },
  }
}
