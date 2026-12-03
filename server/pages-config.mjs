/** Vite rewrites HTML/CSS/chunks; runtime camera assets already use BASE_URL. */
export function pagesBase(value) {
  const base = value?.trim() || './'
  if (base === './') return base
  if (!base.startsWith('/') || base.startsWith('//') || /[?#\\\s]/.test(base) ||
      base.split('/').some(segment => segment === '.' || segment === '..')) {
    throw new Error('VITE_BASE_PATH는 ./ 또는 /저장소이름/ 형태로 설정해 주세요.')
  }
  return base.endsWith('/') ? base : `${base}/`
}
