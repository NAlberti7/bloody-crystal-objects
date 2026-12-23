// Trigger the same Wasm organ as the live website. No synth or samples in JS.
// This offline performance follows art/dive.blood and does not autoplay on the site.
import {readFileSync, writeFileSync} from 'node:fs'
import {Organ} from '../public/engine.js'
const module = new WebAssembly.Module(readFileSync(new URL('../public/organ.wasm', import.meta.url)))
const organ = new Organ(module, 48000)
const beat = 36000
const cycle = 8 * beat
const samples = new Float32Array(cycle * 2)
const notes = [60,67,64,55,62,59,67,64]
organ.event(['mix', 1, 1, 0.74])

function run(frame, length) {
  for(let i = 0; i < length; i += 1024) {
    const n = Math.min(1024, length - i)
    samples.set(organ.render(n).subarray(0, n * 2), (frame + i) * 2)
  }
}
// Keep the third pass, with the previous notes' tails already ringing.
for(let pass = 0; pass < 3; pass++) {
  if (process.argv.includes('--water')) {
    run(0, cycle)
    continue
  }
  for(const [index, midi] of notes.entries()) {
    const start = index * beat
    run(start, 1920)
    organ.event(['strike', midi - 53, midi, index%4 === 0 ? .94 : .76])
    run(start + 1920, 16080)
    organ.event(['release', midi - 53])
    run(start + 18000, beat - 18000)
  }
}
if(!samples.every(Number.isFinite)) throw new Error('Invalid PCM')
writeFileSync(process.argv[2], Buffer.from(samples.buffer))
