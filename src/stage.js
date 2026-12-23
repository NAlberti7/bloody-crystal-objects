// The 3D camera exports one projected keybed for each of the 144 frames.
// Hit geometry is in 2000 x 1000 film coordinates at every viewport size.
const black = new Set([1, 3, 5, 8, 10, 13, 15])
const order = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, ...black]

function keyOutline(q) {
  const p = new Path2D()
  for (const i of [0, 1, 6, 5, 4, 3]) p.lineTo(q[i * 2], q[i * 2 + 1])
  p.closePath()
  return p
}

export function stage({ start, stop }) {
  const canvas = document.querySelector('#keys')
  const ctx = canvas.getContext('2d')
  const film = document.querySelector('#film')
  const portrait = matchMedia('(max-aspect-ratio: 1/1)')
  function source() {
    const tall = portrait.matches
    film.parentElement.classList.toggle('portrait', tall)
    film.poster = import.meta.env.BASE_URL + 'media/' + (tall ? 'portrait.webp' : 'cover.webp')
    film.src = import.meta.env.BASE_URL + 'media/' + (tall ? 'portrait.mp4' : 'pelagic.mp4')
    play()
  }
  portrait.addEventListener('change', source)
  const active = new Set()
  const fingers = new Set()
  let map, caps, frame = -1
  let lastTime = 0

  function paint() {
    ctx.clearRect(0, 0, 2000, 1000)
    if (!caps || !active.size || film.readyState < 2) return
    for (const id of order) {
      if (!active.has(id)) continue
      const { coords: q, hit } = caps[id]
      ctx.save()
      ctx.clip(hit)
      if (!black.has(id)) {
        const safe = new Path2D()
        safe.rect(0, 0, 2000, 1000)
        for (const index of black) safe.addPath(caps[index].hit)
        ctx.clip(safe, 'evenodd')
      }
      // Rotate the original pixels around the key's rear edge.
      const dx = q[2] - q[0], dy = q[3] - q[1]
      const travel = black.has(id) ? 5 : 8
      const gradient = travel / (dx * (q[7] - q[1]) - dy * (q[6] - q[0]))
      ctx.fillStyle = '#151918'
      ctx.fill(hit)
      ctx.setTransform(1, -dy * gradient, 0, 1 + dx * gradient, 0, (dy * q[0] - dx * q[1]) * gradient)
      if (portrait.matches) ctx.drawImage(film, 500, -625, 1000, 2250)
      else ctx.drawImage(film, 0, 0, 2000, 1000)
      ctx.restore()
    }
  }

  function sync(time) {
    lastTime = time
    if (!map) return
    const id = Math.floor(time * 24 + 0.01) % map.length
    if (frame === id) return
    frame = id
    caps = map[id].map(coords => ({ coords, hit: keyOutline(coords) }))
    paint()
  }

  function locate(e) {
    if (!caps) return -1
    const box = canvas.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width * 2000
    const y = (e.clientY - box.top) / box.height * 1000
    for (let i = order.length - 1; i >= 0; i--) {
      if (ctx.isPointInPath(caps[order[i]].hit, x, y)) return order[i]
    }
    return -1
  }
  const point = e => 'object-' + e.pointerId
  canvas.onpointerdown = e => {
    if (e.button !== 0) return
    const id = locate(e)
    if (id < 0) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    fingers.add(e.pointerId)
    start(point(e), id, .85)
  }
  canvas.onpointermove = e => {
    const id = locate(e)
    if (e.pointerType === 'mouse') canvas.style.cursor = id < 0 ? 'auto' : 'pointer'
    if (fingers.has(e.pointerId)) start(point(e), id, .85)
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, e => {
      fingers.delete(e.pointerId)
      stop(point(e))
    })
  }
  // Keep the actual Blood animation running, including when a mobile
  // browser defers playback until its first user gesture.
  film.muted = true
  function play() {
    if (document.hidden) { film.pause(); return }
    if (film.paused) void film.play().catch(() => {})
  }
  window.addEventListener('pageshow', play)
  window.addEventListener('pointerdown', play, { passive: true })
  window.addEventListener('keydown', play)
  if (film.requestVideoFrameCallback) {
    const next = (_, data) => { sync(data.mediaTime); film.requestVideoFrameCallback(next) }
    film.requestVideoFrameCallback(next)
  } else {
    const tick = () => { sync(film.currentTime); if (!film.paused) requestAnimationFrame(tick) }
    film.onplaying = tick
  }
  document.addEventListener('visibilitychange', play)
  fetch(import.meta.env.BASE_URL + 'media/keys.json')
    .then(response => response.json())
    .then(data => { map = data; sync(lastTime) })
    .catch(error => console.error('Key positions unavailable', error))
  source()
  return {
    clear() { active.clear(); paint() },
    light(id, on) {
      if (on) active.add(id)
      else active.delete(id)
      paint()
    }
  }
}
