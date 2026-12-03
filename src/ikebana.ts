import './ikebana/style.css'
import { ArrangementHistory, BACKGROUNDS, BOTANICALS, VESSELS, copy, initialArrangement, newStem, randomArrangement, type Arrangement, type Category, type Stem } from './ikebana/model.ts'
import type { IkebanaRenderer } from './ikebana/renderer.ts'

const icons = {
  undo: '<path d="M8 5 3 10l5 5M3 10h9a6 6 0 0 1 6 6"/>',
  redo: '<path d="m16 5 5 5-5 5m5-5h-9a6 6 0 0 0-6 6"/>',
  shuffle: '<path d="M3 6h3c5 0 6 12 11 12h4m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m4-4c1-2 2-4 4-4h3m-4-4 4 4-4 4"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  preview: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  reset: '<path d="M4 8a9 9 0 1 1-1 7M4 3v5h5"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="1"/><path d="M15 8V3H3v13h5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  rotate: '<path d="M5 9a7 7 0 1 1 0 6M5 4v5h5"/>',
  length: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  fit: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
}
const svg = (name: keyof typeof icons) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const storageKey = 'ikebana-studio-v1'
function restore(): Arrangement {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Arrangement | null
    if (!value || !VESSELS.some(v => v.id === value.vessel) || !BACKGROUNDS.some(b => b.id === value.background) || !Array.isArray(value.stems) || value.stems.length > 50) return initialArrangement()
    if (value.stems.some(s => !BOTANICALS.some(b => b.id === s.botanical) || typeof s.id !== 'string' || !/^stem-[\d-]+$/.test(s.id) || !['x', 'y', 'depth', 'angle', 'turn', 'length', 'size', 'bend', 'seed'].every(key => typeof s[key as keyof Stem] === 'number' && Number.isFinite(s[key as keyof Stem])))) return initialArrangement()
    if (new Set(value.stems.map(s => s.id)).size !== value.stems.length || value.stems.some(s => Math.abs(s.x) > 3 || s.y < -.4 || s.y > 2.5 || Math.abs(s.depth) > .8 || Math.abs(s.angle) > 180 || Math.abs(s.turn) > 180 || s.length < .4 || s.length > 1.6 || s.size < .4 || s.size > 1.7 || Math.abs(s.bend) > 1)) return initialArrangement()
    return value
  } catch { return initialArrangement() }
}
export function createIkebanaRoom(root: HTMLElement) {
  root.innerHTML = `
    <header class="ike-header"><div class="ike-wordmark">IKEBANA<span>いけばな</span></div>
      <div class="ike-toolbar">
        <div class="ike-history"><button data-action="undo" title="실행 취소 (⌘/Ctrl Z)" aria-label="실행 취소">${svg('undo')}</button><button data-action="redo" title="다시 실행 (⌘/Ctrl Shift Z)" aria-label="다시 실행">${svg('redo')}</button></div>
        <button data-action="random" title="랜덤 구성">${svg('shuffle')}<span>랜덤</span></button>
        <button data-action="reset" title="작업 초기화">${svg('reset')}<span>초기화</span></button>
        <button data-action="preview" aria-pressed="false">${svg('preview')}<span>감상</span></button>
        <button data-action="save" class="ike-save">${svg('save')}<span>PNG 저장</span></button>
      </div>
    </header>
    <div class="ike-workspace">
      <aside class="ike-library" aria-label="소재 라이브러리">
        <div class="ike-library-tabs" role="tablist" aria-label="라이브러리 종류"><button role="tab" id="ike-plants-tab" aria-selected="true" aria-controls="ike-plant-panel" data-library="plants">소재 <small>26</small></button><button role="tab" id="ike-vases-tab" aria-selected="false" aria-controls="ike-vase-panel" data-library="vases" tabindex="-1">화기 <small>08</small></button></div>
        <div id="ike-plant-panel" role="tabpanel" aria-labelledby="ike-plants-tab">
          <div class="ike-categories" aria-label="식물 분류">${['All', 'Flowers', 'Branches', 'Leaves', 'Grasses', 'Accents'].map((c, i) => `<button data-category="${c}" aria-pressed="${i === 0}">${c}</button>`).join('')}</div>
          <div class="ike-catalog">${BOTANICALS.map((b, i) => `<button class="ike-card" data-add="${b.id}" data-category-type="${b.category}" aria-label="${b.name} 추가"><span class="ike-card-image"><img data-thumb="${b.id}" alt="" decoding="async"><span class="ike-add">${svg('plus')}</span></span><span class="ike-card-name">${b.name}<small>${String(i + 1).padStart(2, '0')}</small></span></button>`).join('')}</div>
        </div>
        <div id="ike-vase-panel" role="tabpanel" aria-labelledby="ike-vases-tab" hidden><div class="ike-vase-catalog">${VESSELS.map(v => `<button class="ike-card ike-vase" data-vessel="${v.id}" aria-pressed="false"><span class="ike-card-image"><img data-thumb="${v.id}" alt="" decoding="async"></span><span class="ike-card-name">${v.name}</span><small class="ike-material">${v.material}</small></button>`).join('')}</div></div>
      </aside>
      <div class="ike-center">
        <div class="ike-stage" tabindex="0" role="application" aria-label="꽃꽂이 작업 공간. 소재를 클릭해 선택하고 드래그해 이동하세요. 선택 후 방향키로 이동, 대괄호로 회전, Delete로 삭제할 수 있습니다.">
          <canvas class="ike-canvas" aria-label="3D 꽃꽂이 작품"></canvas>
          <div class="ike-loading" role="status">3D 스튜디오 준비 중</div>
          <div class="ike-stage-meta"><span>COMPOSITION <b>01</b></span><span class="ike-view-label">FRONT VIEW</span></div>
          <div class="ike-handles" hidden><svg class="ike-handle-line" aria-hidden="true"><line stroke="currentColor" stroke-width="1" stroke-dasharray="2 5"/></svg><button class="ike-base-handle" data-handle="move" aria-label="줄기 밑동 이동" title="드래그하여 이동"></button><button class="ike-rotate-handle" data-handle="rotate" aria-label="드래그하여 줄기 회전" title="각도 조절">${svg('rotate')}</button><button class="ike-length-handle" data-handle="length" aria-label="드래그하여 줄기 길이 조절" title="길이 조절">${svg('length')}</button></div>
          <button class="ike-preview-exit" data-action="preview" hidden>${svg('close')} 편집으로</button>
          <span class="ike-stage-instruction">소재 선택 · 드래그 이동</span>
        </div>
        <footer class="ike-stage-footer"><div class="ike-backgrounds" aria-label="작품 배경">${BACKGROUNDS.map(b => `<button data-background="${b.id}" style="--swatch:${b.color}" title="${b.name}" aria-label="${b.name}" aria-pressed="false"></button>`).join('')}<span class="ike-background-name">Soft Beige</span></div><div class="ike-camera-tools"><label class="ike-view-control">시점<input type="range" min="-55" max="55" value="0" data-view aria-label="3D 시점 회전"></label><button data-action="fit" class="ike-fit" title="작품 전체를 화면에 맞춤" aria-label="작품 전체를 화면에 맞춤">${svg('fit')}</button></div><span class="ike-resolution">PNG · 2400 × 3000</span></footer>
      </div>
      <aside class="ike-inspector" aria-label="소재 편집">
        <div class="ike-inspector-heading"><span>PROPERTIES</span><span class="ike-selected-number">—</span></div>
        <div class="ike-empty-selection"><span>소재를 선택하세요</span><small>드래그 이동 · 핸들로 회전</small></div>
        <div class="ike-properties" hidden><div class="ike-selection-title"><h2></h2><span>STEM</span></div>
          <div class="ike-sliders">${[
            ['angle', '기울기', -180, 180, 1, '°'], ['turn', '방향', -180, 180, 1, '°'], ['length', '줄기 길이', 40, 160, 1, '%'], ['size', '꽃 · 잎 크기', 40, 170, 1, '%'], ['bend', '휘어짐', -100, 100, 1, ''], ['depth', '앞뒤 깊이', -80, 80, 1, ''],
          ].map(([key, label, min, max, step, unit]) => `<label class="ike-control"><span>${label}<output data-output="${key}">0${unit}</output></span><input type="range" data-property="${key}" aria-label="${label}" min="${min}" max="${max}" step="${step}"></label>`).join('')}</div>
          <div class="ike-position-fields"><label>X<input type="number" data-position="x" min="-3" max="3" step=".05" aria-label="가로 위치"></label><label>Y<input type="number" data-position="y" min="-.4" max="2.5" step=".05" aria-label="밑동 높이"></label></div>
          <div class="ike-object-actions"><button data-action="duplicate">${svg('copy')} 복제</button><button data-action="delete">${svg('trash')} 삭제</button></div>
        </div>
        <div class="ike-layers-heading"><span>COMPOSITION</span><span class="ike-stem-count">06</span></div><div class="ike-layer-list" aria-label="배치한 소재"></div>
        <div class="ike-autosave" role="status">이 기기에 자동 저장</div>
      </aside>
    </div>
    <dialog class="ike-reset-dialog"><form method="dialog"><h2>작품을 비울까요?</h2><p>배치한 소재가 삭제됩니다.<br>실행 취소로 되돌릴 수 있습니다.</p><div><button value="cancel">취소</button><button value="reset" class="ike-confirm">초기화</button></div></form></dialog>
    <p class="sr-only ike-status" role="status" aria-live="polite"></p>
  `
  const query = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)]
  for (const button of all<HTMLButtonElement>('.ike-toolbar button')) button.setAttribute('aria-label', button.title || button.textContent!.trim())
  const history = new ArrangementHistory(restore())
  const stage = query('.ike-stage'), canvas = query<HTMLCanvasElement>('.ike-canvas'), handles = query('.ike-handles')
  let selectedId: string | null = null, active = false, preview = false, renderer: IkebanaRenderer | undefined
  let loading: Promise<void> | undefined, transaction: Arrangement | undefined
  let gesture: { id: number; kind: string; before: Arrangement; startX: number; startY: number; startWorld: { x: number; y: number }; initial: Stem; base: { x: number; y: number }; tip: { x: number; y: number } } | undefined
  const selected = () => history.current.stems.find(s => s.id === selectedId)
  const announce = (message: string) => { query('.ike-status').textContent = message }
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(history.current)); query('.ike-autosave').textContent = '이 기기에 자동 저장' }
    catch { query('.ike-autosave').textContent = '자동 저장 불가 · PNG로 저장하세요' }
  }
  function updateHandles() {
    const stem = selected(); handles.hidden = !stem || preview || !renderer
    if (!stem || !renderer) return
    const { base, tip } = renderer.handles(stem)
    for (const [selector, p] of [['.ike-base-handle', base], ['.ike-rotate-handle', { x: tip.x + 28, y: tip.y - 10 }], ['.ike-length-handle', { x: tip.x + 28, y: tip.y + 27 }]] as const) {
      const button = query(selector); button.style.left = `${p.x}px`; button.style.top = `${p.y}px`
    }
    const line = query<SVGElement & HTMLElement>('.ike-handle-line line')
    line.setAttribute('x1', String(base.x)); line.setAttribute('y1', String(base.y)); line.setAttribute('x2', String(tip.x)); line.setAttribute('y2', String(tip.y))
  }
  function refresh(controls = true) {
    root.dataset.stemCount = String(history.current.stems.length); root.dataset.selected = selectedId ?? ''
    renderer?.sync(history.current); updateHandles()
    query<HTMLButtonElement>('[data-action="undo"]').disabled = !history.canUndo
    query<HTMLButtonElement>('[data-action="redo"]').disabled = !history.canRedo
    all<HTMLButtonElement>('[data-vessel]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vessel === history.current.vessel)))
    all<HTMLButtonElement>('[data-background]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.background === history.current.background)))
    query('.ike-background-name').textContent = BACKGROUNDS.find(b => b.id === history.current.background)!.name
    if (!controls) return
    const stem = selected()
    query('.ike-empty-selection').hidden = !!stem; query('.ike-properties').hidden = !stem
    query('.ike-selected-number').textContent = stem ? String(history.current.stems.indexOf(stem) + 1).padStart(2, '0') : '—'
    if (stem) {
      query('.ike-selection-title h2').textContent = BOTANICALS.find(b => b.id === stem.botanical)!.name
      for (const input of all<HTMLInputElement>('[data-property]')) {
        const key = input.dataset.property as 'angle' | 'turn' | 'length' | 'size' | 'bend' | 'depth'
        const value = stem[key] * (['length', 'size', 'bend', 'depth'].includes(key) ? 100 : 1)
        input.value = String(Math.round(value)); query(`[data-output="${key}"]`).textContent = `${Math.round(value)}${['angle', 'turn'].includes(key) ? '°' : ['length', 'size'].includes(key) ? '%' : ''}`
      }
      for (const input of all<HTMLInputElement>('[data-position]')) input.value = stem[input.dataset.position as 'x' | 'y'].toFixed(2)
    }
    query('.ike-stem-count').textContent = String(history.current.stems.length).padStart(2, '0')
    query('.ike-layer-list').innerHTML = [...history.current.stems].sort((a, b) => b.depth - a.depth).map(s => `<button data-select="${s.id}" aria-pressed="${s.id === selectedId}"><i style="background:${BOTANICALS.find(b => b.id === s.botanical)!.color}"></i><span>${BOTANICALS.find(b => b.id === s.botanical)!.name}</span><small>${String(history.current.stems.indexOf(s) + 1).padStart(2, '0')}</small></button>`).join('')
  }
  function finishEdit() {
    if (!transaction) return
    history.commit(transaction); transaction = undefined; persist(); refresh()
  }
  function change(action: () => void) {
    finishEdit(); const before = copy(history.current); action(); history.commit(before); persist(); refresh()
  }
  function setPreview(value: boolean) {
    preview = value; root.classList.toggle('is-preview', value)
    query('.ike-preview-exit').hidden = !value
    query('[data-action="preview"]').setAttribute('aria-pressed', String(value)); updateHandles()
    requestAnimationFrame(resize)
  }
  function perform(action: string) {
    endGesture()
    if (action === 'undo' || action === 'redo') { finishEdit(); history[action](); if (!selected()) selectedId = null; persist(); refresh() }
    if (action === 'random') change(() => { history.current = randomArrangement(history.current); selectedId = null })
    if (action === 'reset') { const dialog = query<HTMLDialogElement>('.ike-reset-dialog'); dialog.returnValue = ''; dialog.showModal() }
    if (action === 'delete' && selected()) change(() => { history.current.stems = history.current.stems.filter(s => s.id !== selectedId); selectedId = null })
    if (action === 'duplicate' && selected()) {
      if (history.current.stems.length >= 50) { announce('소재는 최대 50개까지 배치할 수 있습니다.'); return }
      change(() => { const stem = selected()!, duplicate = newStem(stem.botanical, { ...copy(stem), id: newStem(stem.botanical).id, x: Math.min(3, stem.x + .12), depth: Math.min(.8, stem.depth + .03) }); history.current.stems.push(duplicate); selectedId = duplicate.id })
    }
    if (action === 'preview') setPreview(!preview)
    if (action === 'fit') { renderer?.fit(); updateHandles() }
    if (action === 'save') void save()
  }
  root.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!button) return
    if (button.dataset.action) { perform(button.dataset.action); return }
    if (button.dataset.add) {
      if (history.current.stems.length >= 50) { announce('소재는 최대 50개까지 배치할 수 있습니다.'); return }
      change(() => { const stem = newStem(button.dataset.add!, { angle: (history.current.stems.length % 5 - 2) * 7, depth: .1 }); history.current.stems.push(stem); selectedId = stem.id }); announce(`${BOTANICALS.find(b => b.id === button.dataset.add)!.name} 추가`)
    }
    if (button.dataset.vessel) change(() => { history.current.vessel = button.dataset.vessel! })
    if (button.dataset.background) change(() => { history.current.background = button.dataset.background! })
    if (button.dataset.select) { finishEdit(); selectedId = button.dataset.select; refresh() }
    if (button.dataset.category) {
      const category = button.dataset.category as Category | 'All'
      all('[data-category]').forEach(b => b.setAttribute('aria-pressed', String(b === button)))
      all('[data-category-type]').forEach(card => { card.hidden = category !== 'All' && card.dataset.categoryType !== category })
    }
    if (button.dataset.library) setLibrary(button.dataset.library)
  })
  function setLibrary(tab: string) {
    all<HTMLButtonElement>('[data-library]').forEach(b => { const on = b.dataset.library === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1 })
    query('#ike-plant-panel').hidden = tab !== 'plants'; query('#ike-vase-panel').hidden = tab !== 'vases'
  }
  for (const button of all<HTMLButtonElement>('[data-library]')) button.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault(); const tab = e.key === 'Home' ? 'plants' : e.key === 'End' ? 'vases' : button.dataset.library === 'plants' ? 'vases' : 'plants'; setLibrary(tab); query(`[data-library="${tab}"]`).focus()
  })
  query<HTMLDialogElement>('.ike-reset-dialog').addEventListener('close', e => {
    if ((e.target as HTMLDialogElement).returnValue === 'reset') change(() => { history.current.stems = []; selectedId = null })
  })
  for (const input of all<HTMLInputElement>('[data-property], [data-position]')) {
    input.addEventListener('pointerdown', () => { if (!transaction) transaction = copy(history.current) })
    input.addEventListener('input', () => {
      const stem = selected(); if (!stem || !Number.isFinite(input.valueAsNumber)) return
      if (!transaction) transaction = copy(history.current)
      const value = Math.min(Number(input.max), Math.max(Number(input.min), input.valueAsNumber))
      if (input.dataset.property) {
        const key = input.dataset.property as 'angle' | 'turn' | 'length' | 'size' | 'bend' | 'depth'
        stem[key] = value / (['length', 'size', 'bend', 'depth'].includes(key) ? 100 : 1)
        query(`[data-output="${key}"]`).textContent = `${value}${['angle', 'turn'].includes(key) ? '°' : ['length', 'size'].includes(key) ? '%' : ''}`
      } else stem[input.dataset.position as 'x' | 'y'] = value
      refresh(false)
    })
    input.addEventListener('change', finishEdit); input.addEventListener('blur', finishEdit)
  }
  query<HTMLInputElement>('[data-view]').addEventListener('input', e => {
    renderer?.setOrbit((e.target as HTMLInputElement).valueAsNumber); updateHandles()
    query('.ike-view-label').textContent = (e.target as HTMLInputElement).value === '0' ? 'FRONT VIEW' : 'ORBIT VIEW'
  })
  stage.addEventListener('pointerdown', e => {
    if (!renderer || preview || gesture || !e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest('[data-action]')) return
    const handle = (e.target as HTMLElement).closest<HTMLElement>('[data-handle]')
    const hit = handle ? selectedId : renderer.hit(e.clientX, e.clientY)
    finishEdit(); selectedId = hit ?? null; refresh()
    const stem = selected(); if (!stem) return
    e.preventDefault(); stage.focus({ preventScroll: true })
    const position = renderer.worldAt(e.clientX, e.clientY, stem.depth), points = renderer.handles(stem)
    gesture = { id: e.pointerId, kind: handle?.dataset.handle ?? 'move', before: copy(history.current), startX: e.clientX, startY: e.clientY, startWorld: position, initial: copy(stem), ...points }
    stage.setPointerCapture(e.pointerId); stage.classList.add('is-dragging')
  })
  stage.addEventListener('pointermove', e => {
    if (!gesture || e.pointerId !== gesture.id || !renderer) return
    const stem = selected(); if (!stem) return
    const g = gesture
    if (g.kind === 'move') {
      const position = renderer.worldAt(e.clientX, e.clientY, stem.depth)
      stem.x = Math.max(-3, Math.min(3, g.initial.x + position.x - g.startWorld.x)); stem.y = Math.max(-.4, Math.min(2.5, g.initial.y + position.y - g.startWorld.y))
    } else {
      const rect = stage.getBoundingClientRect(), x = e.clientX - rect.left - g.base.x, y = e.clientY - rect.top - g.base.y
      const sx = g.startX - rect.left - g.base.x, sy = g.startY - rect.top - g.base.y
      if (g.kind === 'rotate') { const delta = Math.atan2(Math.sin(Math.atan2(y, x) - Math.atan2(sy, sx)), Math.cos(Math.atan2(y, x) - Math.atan2(sy, sx))); stem.angle = Math.max(-180, Math.min(180, g.initial.angle + delta * 180 / Math.PI)) }
      else stem.length = Math.max(.4, Math.min(1.6, g.initial.length * Math.hypot(x, y) / Math.max(1, Math.hypot(sx, sy))))
    }
    refresh(false)
  })
  function endGesture(cancel = false) {
    if (!gesture) return
    const g = gesture; gesture = undefined
    if (cancel) history.current = g.before; else { history.commit(g.before); persist() }
    if (stage.hasPointerCapture(g.id)) stage.releasePointerCapture(g.id)
    stage.classList.remove('is-dragging'); refresh()
  }
  stage.addEventListener('pointerup', e => { if (e.pointerId === gesture?.id) endGesture() })
  stage.addEventListener('pointercancel', () => endGesture(true))
  stage.addEventListener('lostpointercapture', () => endGesture())
  addEventListener('blur', () => endGesture())
  document.addEventListener('visibilitychange', () => { if (document.hidden) { endGesture(); finishEdit() } })
  addEventListener('keydown', e => {
    if (!active || root.hidden || document.hidden || e.isComposing || (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable="true"],dialog[open]'))) return
    const command = e.ctrlKey || e.metaKey
    if (command && e.key.toLowerCase() === 'z') { e.preventDefault(); perform(e.shiftKey ? 'redo' : 'undo'); return }
    if (command && e.key.toLowerCase() === 'y') { e.preventDefault(); perform('redo'); return }
    if (e.key === 'Escape') { if (gesture) endGesture(true); else if (preview) setPreview(false); else { selectedId = null; refresh() }; return }
    if (preview) return
    if (command && e.key.toLowerCase() === 'd') { e.preventDefault(); perform('duplicate'); return }
    const stem = selected(); if (!stem || !(e.target instanceof HTMLElement && (e.target === stage || stage.contains(e.target)))) return
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); perform('delete') }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '[', ']'].includes(e.key)) {
      e.preventDefault(); const step = e.shiftKey ? .15 : .03
      change(() => { if (e.key === '[' || e.key === ']') stem.angle = Math.max(-180, Math.min(180, stem.angle + (e.key === '[' ? -2 : 2))); else { stem.x = Math.max(-3, Math.min(3, stem.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0))); stem.y = Math.max(-.4, Math.min(2.5, stem.y + (e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0))) } })
    }
  })
  async function save() {
    if (!renderer) { announce('3D 화면이 준비된 후 저장할 수 있습니다.'); return }
    const button = query<HTMLButtonElement>('[data-action="save"]'); button.disabled = true
    try {
      finishEdit(); endGesture(); const { blob } = await renderer.exportPNG(), url = URL.createObjectURL(blob)
      const link = document.createElement('a'); link.href = url; link.download = `IKEBANA-${new Date().toISOString().slice(0, 10)}.png`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000)
      announce('2400 × 3000 PNG를 저장했습니다.')
    } catch { announce('저장하지 못했습니다. 다시 시도해 주세요.') }
    finally { button.disabled = false }
  }
  function resize() { if (!active || !renderer) return; renderer.resize(stage.clientWidth, stage.clientHeight); updateHandles() }
  const observer = new ResizeObserver(resize); observer.observe(stage)
  async function initialize() {
    try {
      const module = await import('./ikebana/renderer.ts')
      renderer = new module.IkebanaRenderer(canvas); renderer.setActive(active); refresh(); resize(); query('.ike-loading').hidden = true
      void module.makeThumbnails((id, image) => { const img = query<HTMLImageElement>(`[data-thumb="${id}"]`); img.src = image }).catch(() => announce('일부 소재 미리보기를 불러오지 못했습니다.'))
    } catch {
      query('.ike-loading').innerHTML = '3D 화면을 준비할 수 없습니다.<br>WebGL을 지원하는 브라우저를 사용해 주세요.<button data-retry>다시 시도</button>'
      query('[data-retry]').addEventListener('click', () => { loading = initialize() }, { once: true })
    }
  }
  refresh()
  return {
    activate() { active = true; renderer?.setActive(true); loading ??= initialize(); requestAnimationFrame(resize) },
    deactivate() { active = false; endGesture(); finishEdit(); renderer?.setActive(false) },
  }
}
