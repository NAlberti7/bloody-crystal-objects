import { collection } from './collection.js'
import { terminal, physicalKey } from './terminal.js'
import * as audio from './audio.js'
import { stage } from './stage.js'

const codes = Array.from('AWSEDRFGYHUJKOLP;', c => c === ';' ? 'Semicolon' : 'Key' + c)
const held = new Map()
const sustained = new Set()
let octave = 0
let pedal = false
const display = terminal(key => {
  if (!computer) return
  const id = physicalKey({ key })
  if (id < 0) return
  start('input', id, 1, key)
  stop('input')
})
const instrument = stage({ start, stop, terminal: display })
let computer = false

collection(object => {
  panic()
  display.clear()
  computer = object.id === 'computer'
  instrument.select(object)
})

audio.prime()
// Any gesture unlocks the water, including a touch away from the instrument.
for (const name of ['pointerdown', 'keydown', 'touchend', 'click']) {
  window.addEventListener(name, audio.wake, { capture: true, passive: true })
}

function start(source, id, velocity = 0.8, character) {
  if (held.get(source) === id) return
  stop(source)
  if (id < 0) return
  held.set(source, id)
  if (computer) {
    display.type(id, character)
    audio.keystroke(id)
    instrument.light(id, true)
    return
  }
  sustained.delete(id)
  audio.down(id, 53 + id + octave * 12, velocity)
  instrument.light(id, true)
}

function release(id) {
  if (!computer) audio.up(id)
  instrument.light(id, false)
}
function stop(source) {
  const id = held.get(source)
  if (id === undefined) return
  held.delete(source)
  if ([...held.values()].includes(id)) return
  if (pedal) sustained.add(id)
  else release(id)
}
function panic() {
  held.clear()
  sustained.clear()
  pedal = false
  audio.reset()
  instrument.clear()
}

window.addEventListener('keydown', e => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (e.repeat) {
    if (e.target.classList?.contains('crt-input')) e.preventDefault()
    return
  }
  if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest?.('a, button')) return
  if (computer) {
    if (e.isComposing) return
    const key = physicalKey(e)
    if (key < 0) return
    e.preventDefault()
    start(e.code, key, 1, e.key)
    return
  }
  const id = codes.indexOf(e.code)
  if (id >= 0) start(e.code, id)
  else if (e.code === 'KeyZ' || e.code === 'KeyX') {
    panic()
    octave = Math.max(-2, Math.min(2, octave + (e.code === 'KeyX' ? 1 : -1)))
  }
  else if (e.code === 'Space') pedal = true
  else if (e.code === 'Escape') panic()
  else return
  e.preventDefault()
})
window.addEventListener('keyup', e => {
  if (!computer && e.code === 'Space') {
    pedal = false
    sustained.forEach(release)
    sustained.clear()
  } else stop(e.code)
})
window.addEventListener('blur', panic)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { panic(); audio.suspend() }
  else audio.resume()
})
