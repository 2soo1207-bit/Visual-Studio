function seededRandom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

/** Blend cloud-shaped letters into soft fog, with a separate drifting veil. */
export function paintCloudTitle(heading: HTMLElement) {
  let cloud = heading.querySelector<HTMLCanvasElement>('.cloud-lettering')
  if (!cloud) {
    cloud = document.createElement('canvas')
    cloud.className = 'cloud-lettering'
    cloud.setAttribute('aria-hidden', 'true')
    heading.append(cloud)
  }
  let haze = heading.querySelector<HTMLCanvasElement>('.cloud-haze')
  if (!haze) {
    haze = document.createElement('canvas')
    haze.className = 'cloud-haze'
    haze.setAttribute('aria-hidden', 'true')
    heading.prepend(haze)
  }

  const style = getComputedStyle(heading)
  const fontSize = Number.parseFloat(style.fontSize)
  const padding = Math.ceil(fontSize * 0.65)
  const bounds = heading.getBoundingClientRect()
  const width = Math.ceil(bounds.width) + padding * 2
  const height = Math.ceil(bounds.height) + padding * 2
  const ratio = Math.min(devicePixelRatio || 1, 2)
  for (const layer of [cloud, haze]) {
    layer.width = Math.ceil(width * ratio)
    layer.height = Math.ceil(height * ratio)
    layer.style.width = `${width}px`
    layer.style.height = `${height}px`
    layer.style.left = `${-padding}px`
    layer.style.top = `${-padding}px`
  }

  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const maskCtx = mask.getContext('2d', { willReadFrequently: true })!
  maskCtx.font = `600 ${fontSize}px ${style.fontFamily}`
  maskCtx.letterSpacing = style.letterSpacing
  maskCtx.textAlign = 'center'
  maskCtx.textBaseline = 'middle'
  maskCtx.fillText(heading.dataset.title!, width / 2, height / 2)
  const pixels = maskCtx.getImageData(0, 0, width, height).data
  const texture = document.createElement('canvas')
  texture.width = width
  texture.height = height
  const ctx = texture.getContext('2d')!
  const random = seededRandom(42719)
  const step = Math.max(2.4, fontSize * 0.078)
  const puffs: { x: number; y: number; radius: number; light: number }[] = []

  for (let y = padding; y < height - padding; y += step) {
    for (let x = padding; x < width - padding; x += step) {
      const jitterX = x + (random() - 0.5) * step * 0.7
      const jitterY = y + (random() - 0.5) * step * 0.7
      const alpha = pixels[(Math.floor(jitterY) * width + Math.floor(jitterX)) * 4 + 3]!
      if (alpha < 100) continue
      puffs.push({
        x: jitterX, y: jitterY,
        radius: step * (0.9 + random() * 0.6),
        light: 0.85 + random() * 0.15,
      })
    }
  }

  // A soft underlayer joins the puffs without leaving hard font outlines.
  ctx.save()
  ctx.filter = `blur(${Math.max(2, fontSize * 0.035)}px)`
  ctx.globalAlpha = 0.38
  ctx.drawImage(mask, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#bccbdf'
  ctx.fillRect(0, 0, width, height)
  ctx.restore()

  // The cloud texture is softened as a whole below, merging individual lobes.
  puffs.sort((a, b) => b.y - a.y)
  for (const puff of puffs) {
    const { x, y, radius, light } = puff
    const mist = ctx.createRadialGradient(x, y, radius * 0.35, x, y, radius * 1.6)
    mist.addColorStop(0, `rgba(193, 209, 230, ${0.13 * light})`)
    mist.addColorStop(1, 'rgba(171, 193, 222, 0)')
    ctx.fillStyle = mist
    ctx.beginPath()
    ctx.arc(x, y, radius * 1.6, 0, Math.PI * 2)
    ctx.fill()

    const body = ctx.createRadialGradient(x - radius * 0.25, y - radius * 0.4, 0, x, y, radius)
    body.addColorStop(0, `rgba(246, 249, 252, ${0.85 * light})`)
    body.addColorStop(0.42, `rgba(226, 236, 246, ${0.8 * light})`)
    body.addColorStop(0.78, `rgba(186, 205, 226, ${0.63 * light})`)
    body.addColorStop(1, 'rgba(137, 162, 195, 0)')
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.ellipse(x, y, radius * 1.12, radius, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Uneven ribbons let the night show through, like wind thinning the mist.
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.filter = `blur(${Math.max(1, fontSize * 0.025)}px)`
  for (let i = 0; i < 7; i++) {
    const y = height / 2 + (i - 3) * fontSize * 0.12
    const phase = random() * Math.PI * 2
    ctx.strokeStyle = `rgba(0, 0, 0, ${0.16 + random() * 0.22})`
    ctx.lineWidth = fontSize * (0.025 + random() * 0.025)
    ctx.beginPath()
    for (let x = 0; x <= width; x += 8) {
      const wave = y + Math.sin(x / (fontSize * 1.4) + phase) * fontSize * 0.04
      if (x === 0) ctx.moveTo(x, wave)
      else ctx.lineTo(x, wave)
    }
    ctx.stroke()
  }
  ctx.restore()

  const cloudCtx = cloud.getContext('2d')!
  cloudCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
  cloudCtx.filter = `blur(${Math.max(2.5, fontSize * 0.08)}px)`
  cloudCtx.globalAlpha = 0.3
  cloudCtx.drawImage(texture, 0, 0)
  cloudCtx.filter = `blur(${Math.max(0.8, fontSize * 0.025)}px)`
  cloudCtx.globalAlpha = 0.78
  cloudCtx.drawImage(texture, 0, 0)

  const hazeCtx = haze.getContext('2d')!
  hazeCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
  hazeCtx.filter = `blur(${Math.max(5, fontSize * 0.16)}px)`
  hazeCtx.translate(width / 2, height / 2)
  hazeCtx.scale(1.035, 1.22)
  hazeCtx.drawImage(texture, -width / 2, -height / 2)
  heading.dataset.ready = 'true'
}

export function paintMoon(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const x = width * 0.82
  const y = Math.max(116, Math.min(height * 0.18, 175))
  const radius = Math.max(25, Math.min(width * 0.029, 43))
  ctx.save()
  ctx.translate(x, y)

  const halo = ctx.createRadialGradient(0, 0, radius * 0.8, 0, 0, radius * 4.8)
  halo.addColorStop(0, 'rgba(230, 228, 205, 0.17)')
  halo.addColorStop(0.2, 'rgba(211, 220, 220, 0.065)')
  halo.addColorStop(0.6, 'rgba(160, 189, 216, 0.025)')
  halo.addColorStop(1, 'rgba(160, 189, 216, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(-radius * 5, -radius * 5, radius * 10, radius * 10)

  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.clip()
  const surface = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, 0, 0, 0, radius * 1.3)
  surface.addColorStop(0, '#f7f3dc')
  surface.addColorStop(0.55, '#e3e2cc')
  surface.addColorStop(1, '#a8b4ad')
  ctx.fillStyle = surface
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2)

  const seas = [[-0.3, -0.27, 0.32], [0.14, -0.43, 0.25], [0.31, -0.04, 0.3], [-0.45, 0.14, 0.2], [0.05, 0.3, 0.18]]
  for (const [sx, sy, size] of seas as [number, number, number][]) {
    const r = radius * size
    const shade = ctx.createRadialGradient(radius * sx, radius * sy, 0, radius * sx, radius * sy, r)
    shade.addColorStop(0, 'rgba(104, 121, 121, 0.27)')
    shade.addColorStop(0.65, 'rgba(122, 137, 129, 0.13)')
    shade.addColorStop(1, 'rgba(122, 137, 129, 0)')
    ctx.fillStyle = shade
    ctx.fillRect(radius * sx - r, radius * sy - r, r * 2, r * 2)
  }

  const random = seededRandom(9471)
  for (let i = 0; i < 210; i++) {
    const angle = random() * Math.PI * 2
    const distance = Math.sqrt(random()) * radius
    const craterX = Math.cos(angle) * distance
    const craterY = Math.sin(angle) * distance
    const size = radius * (0.008 + random() ** 3 * 0.07)
    ctx.fillStyle = `rgba(103, 121, 121, ${0.025 + random() * 0.09})`
    ctx.beginPath()
    ctx.ellipse(craterX, craterY, size * 1.2, size, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 234, 0.12)'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.arc(craterX, craterY, size, 0.1, Math.PI * 0.8)
    ctx.stroke()
  }
  ctx.restore()
}
