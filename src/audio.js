// The audio context is opened by a gesture. Compile the small module early
// so the first note doesn't have to wait for a network round trip.
const url = file => import.meta.env.BASE_URL + file
const load = async () => {
  const res = await fetch(url('organ.wasm'))
  if (!res.ok) throw new Error('Organ module unavailable')
  return WebAssembly.compile(await res.arrayBuffer())
}

let modulePromise = load()
modulePromise.catch(() => {})
let context, send, setup
let queue = []

async function attach() {
  const module = await modulePromise
  let node
  try {
    if (!context.audioWorklet) throw new Error('No audio worklet')
    await context.audioWorklet.addModule(url('organ-worklet.js'))
    node = new AudioWorkletNode(context, 'pelagic', {
      numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
      processorOptions: { module }
    })
    node.onprocessorerror = () => document.dispatchEvent(new Event('audioerror'))
    send = event => node.port.postMessage(event)
  } catch {
    // Same DSP for a local, non-secure LAN preview without worklet support.
    const { Organ } = await import(/* @vite-ignore */ url('engine.js'))
    const organ = new Organ(module, context.sampleRate)
    node = context.createScriptProcessor(512, 0, 2)
    node.onaudioprocess = ({ outputBuffer }) => organ.fill(
      outputBuffer.getChannelData(0), outputBuffer.getChannelData(1)
    )
    send = event => organ.event(event)
  }
  node.connect(context.destination)
  send(['mix', 1, 1, 0.74])
  for (const event of queue) send(event)
  queue = []
}

// Start immediately where the browser permits Web Audio autoplay.
export function prime() {
  if (!window.AudioContext) return
  context ??= new AudioContext({ latencyHint: 'interactive' })
  if (context.state === 'running') wake()
  context.onstatechange = () => {
    if (context.state === 'running' && !setup) wake()
  }
}

export function wake() {
  if (!window.AudioContext) return
  context ??= new AudioContext({ latencyHint: 'interactive' })
  if (context.state !== 'running') void context.resume()
  setup ??= attach().catch(error => {
    console.error(error)
    queue = []
    setup = undefined
    modulePromise = load()
    modulePromise.catch(() => {})
    document.dispatchEvent(new Event('audioerror'))
  })
}

function dispatch(event) {
  if (send) send(event)
  else if (setup) queue.push(event)
}

export function down(id, midi, velocity) {
  wake()
  dispatch(['strike', id, midi, velocity])
}

export function keystroke(id) {
  wake()
  dispatch(['keystroke', id])
}

export function up(id) {
  dispatch(['release', id])
}

export function reset() {
  dispatch(['allOff'])
}

export function suspend() {
  if (context && context.state === 'running') void context.suspend()
}

export function resume() {
  if (context && context.state !== 'running') void context.resume()
}
