// Add the next object's URL here when its page is ready.
const objects = [new URL(import.meta.env.BASE_URL, location.origin)]
const next = document.querySelector('#next')
const index = objects.findIndex(page => page.pathname === location.pathname)
next.disabled = objects.length < 2
next.addEventListener('click', () => {
  if (!next.disabled) location.assign(objects[(Math.max(0, index) + 1) % objects.length])
})
