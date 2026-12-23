import { media, format, portrait } from './collection.js'

// The 3D camera exports one projected keybed for each of the 144 frames.
// Hit geometry is in 2000 x 1000 film coordinates at every viewport size.
const black = new Set([1, 3, 5, 8, 10, 13, 15])
const order = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, ...black]

function keyOutline(q, computer) {
  const p = new Path2D()
  for (const i of computer ? [0, 1, 2, 3] : [0, 1, 6, 5, 4, 3]) p.lineTo(q[i * 2], q[i * 2 + 1])
  p.closePath()
  return p
}

export function stage({ start, stop, terminal }) {
  const canvas = document.querySelector('#keys')
  const ctx = canvas.getContext('2d')
  const film = document.querySelector('#film')
  let object, computer = false
  let map, caps, screen, frame = -1
  let lastTime = 0

  function source() {
    const [video, still] = format(object)
    film.parentElement.classList.toggle('portrait', portrait.matches)
    film.poster = media(still)
    film.src = media(video)
    frame = -1
    sync(0)
    play()
  }
  portrait.addEventListener('change', source)
  const active = new Set()
  const fingers = new Set()

  function paint() {
    ctx.clearRect(0, 0, 2000, 1000)
    if (computer && screen) terminal.draw(ctx, screen, frame)
    if (!caps || !active.size || film.readyState < 2) return
    for (const id of computer ? active : order) {
      if (!active.has(id)) continue
      const { coords: q, hit } = caps[id]
      ctx.save()
      ctx.clip(hit)
      if (computer) {
        ctx.fillStyle = 'rgba(8, 22, 20, .72)'
        ctx.fill(hit)
        ctx.translate(0, 3.4)
      } else if (!black.has(id)) {
        const safe = new Path2D()
        safe.rect(0, 0, 2000, 1000)
        for (const index of black) safe.addPath(caps[index].hit)
        ctx.clip(safe, 'evenodd')
      }
      if (!computer) {
        // Pivot the original pixels around the piano key's rear edge.
        const dx = q[2] - q[0], dy = q[3] - q[1]
        const travel = black.has(id) ? 5 : 8
        const gradient = travel / (dx * (q[7] - q[1]) - dy * (q[6] - q[0]))
        ctx.fillStyle = '#151918'
        ctx.fill(hit)
        ctx.setTransform(1, -dy * gradient, 0, 1 + dx * gradient, 0, (dy * q[0] - dx * q[1]) * gradient)
      }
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
    const points = computer ? map[id][0] : map[id]
    screen = computer ? map[id][1] : null
    caps = points.map(coords => ({ coords, hit: keyOutline(coords, computer) }))
    paint()
  }

  // Mobile users can touch the tube to type with the native keyboard.
  function onScreen(x, y) {
    if (!computer || !screen) return false
    const [a,b,c,d,g,h] = screen
    const dx = x-a, dy = y-b
    const det = (c-a)*(h-b) - (d-b)*(g-a)
    const u = (dx*(h-b) - dy*(g-a)) / det
    const v = (dy*(c-a) - dx*(d-b)) / det
    return u > -.04 && u < 1.09 && v > -4 && v < 1.14
  }
  function locate(e) {
    if (!caps) return -1
    const box = canvas.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width * 2000
    const y = (e.clientY - box.top) / box.height * 1000
    if (computer) {
      if (onScreen(x,y)) return -2
      // The keyboard is strongly foreshortened. Include the front faces
      // and small gaps between buttons by testing the nearest key top.
      let closest = -1
      let distance = e.pointerType === 'touch' ? 29 : 16
      for (const [id, { hit, coords: q }] of caps.entries()) {
        if (ctx.isPointInPath(hit, x, y)) return id
        const dx = x - (q[0]+q[4]) / 2
        const dy = y - (q[1]+q[5]) / 2
        const d = Math.hypot(dx, dy)
        if (d < distance) {
          distance = d
          closest = id
        }
      }
      return closest
    }
    for (let i = order.length - 1; i >= 0; i--) {
      if (ctx.isPointInPath(caps[order[i]].hit, x, y)) return order[i]
    }
    return -1
  }
  const point = e => 'object-' + e.pointerId
  canvas.onpointerdown = e => {
    if (e.button !== 0) return
    const id = locate(e)
    if (id === -2) {
      e.preventDefault()
      terminal.focus()
      return
    }
    if (id < 0) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    fingers.add(e.pointerId)
    start(point(e), id, .85)
  }
  canvas.onpointermove = e => {
    const id = locate(e)
    if (e.pointerType === 'mouse') canvas.style.cursor = id === -2 ? 'text' : id < 0 ? 'auto' : 'pointer'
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
  const maps = new Map()
  return {
    select(item) {
      object = item
      computer = item.id === 'computer'
      canvas.setAttribute('aria-label', computer ? 'Type on the glass computer' : 'Play the glass organ')
      canvas.style.cursor = 'auto'
      active.clear()
      fingers.clear()
      screen = caps = null
      map = maps.get(item.map)
      paint()
      source()
      if (!map) {
        fetch(media(item.map+'.json'))
          .then(response => response.json())
          .then(data => {
            maps.set(item.map, data)
            if (item !== object) return
            map = data
            sync(lastTime)
          })
          .catch(error => console.error('Key positions unavailable', error))
      }
    },
    clear() { active.clear(); fingers.clear(); paint() },
    light(id, on) {
      if (on) active.add(id)
      else active.delete(id)
      paint()
    }
  }
}
