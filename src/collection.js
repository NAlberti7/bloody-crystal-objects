const objects = [
  {
    id: 'organ', hash: '', label: 'Floating glass organ', map: 'keys',
    wide: ['pelagic.mp4', 'cover.webp'], tall: ['portrait.mp4', 'portrait.webp']
  },
  {
    id: 'computer', hash: '#computer', label: 'Floating glass computer', map: 'terminal',
    wide: ['terminal.mp4', 'terminal.webp'], tall: ['terminal-portrait.mp4', 'terminal-portrait.webp']
  }
]

export const media = file => import.meta.env.BASE_URL + 'media/' + file
export const portrait = matchMedia('(max-aspect-ratio: 1/1)')
export const format = object => portrait.matches ? object.tall : object.wide

export function collection(select) {
  const next = document.querySelector('#next')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let current
  let requested
  async function show() {
    const object = objects.find(item => item.hash === location.hash) ?? objects[0]
    if (object === requested) return
    requested = object
    const apply = () => {
      if (requested !== object) return
      current = object
      document.querySelector('main').setAttribute('aria-label', object.label)
      select(object)
    }
    if (!current || reduce.matches || !document.startViewTransition) {
      apply()
      return
    }
    // Decode the new poster before changing the video source so slow
    // connections still have an image throughout the dissolve.
    const poster = new Image()
    poster.src = media(format(object)[1])
    await poster.decode().catch(() => {})
    if (requested === object && current !== object) document.startViewTransition(apply)
  }

  next.disabled = objects.length < 2
  next.addEventListener('click', event => {
    if (event.detail) next.blur()
    const object = objects[(objects.indexOf(requested) + 1) % objects.length]
    history.pushState(null, '', location.pathname + location.search + object.hash)
    show()
  })
  window.addEventListener('popstate', show)
  window.addEventListener('hashchange', show)
  show()
}
