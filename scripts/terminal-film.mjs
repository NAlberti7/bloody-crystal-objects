// Run from blood/ via make. Both film crops and the square clip use the same
// exposure. Pipe frames straight to the encoder to bound scratch disk space.
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { mkdirSync, readFileSync, renameSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(process.argv[2], 'terminal')
const media = '../public/media'
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
const size = 1152
const frames = 144
const frame = i => join(dir, 'f' + String(i).padStart(5, '0') + '.png')
const args = ['-hide_banner', '-loglevel', 'error', '-y']
mkdirSync(dir, {recursive: true})
mkdirSync('../press', {recursive: true})
mkdirSync(media, {recursive: true})

const renders = [
  ['terminal', '2304:1152', '2304:1152', 18],
  ['terminal-portrait', '1152:2592', '864:1944', 19],
  ['computer', '1152:1152', '1152:1152', 16]
]
if (!existsSync(frame(0))) {
  execFileSync('./pelagic', [size,13,0,1,dir,'terminal'], {stdio:'inherit'})
}
for (const [name,crop,scale] of renders.slice(0,2)) {
  execFileSync(ffmpeg, [...args, '-i',frame(0),'-vf','crop='+crop+',scale='+scale,
    '-frames:v','1','-quality','93',join(media,name+'.webp')])
}

const encode = spawn(ffmpeg, [...args, '-f','image2pipe','-framerate','24','-c:v','png','-i','pipe:0',
  ...renders.flatMap(([name, crop, scale, quality]) => [
    '-map','0:v:0','-an','-vf','crop='+crop+',scale='+scale+':out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v','libx264','-threads','3','-preset','medium','-crf',quality,'-g','48','-movflags','+faststart',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',join(dir,name+'.mp4')
  ])], {stdio:['pipe','ignore','inherit']})
const encoded = once(encode, 'close')
const send = async file => {
  if (!encode.stdin.write(readFileSync(file))) await once(encode.stdin, 'drain')
}
await send(frame(0))
try {
  // Every output file is atomically renamed into place by the Blood renderer.
  for (let first=1; first<=frames; first+=12) {
    const last = Math.min(frames+1,first+12)
    const render = spawn('./pelagic', [size,13,first,last,dir,'terminal'], {stdio:['ignore','pipe','inherit']})
    const rendered = once(render,'close')
    const lines = createInterface({input:render.stdout})
    let next = first
    const consume = async () => {
      while (next<last && next<frames && existsSync(frame(next))) {
        await send(frame(next))
        unlinkSync(frame(next++))
      }
    }
    for await (const line of lines) {
      console.log(line)
      await consume()
    }
    if ((await rendered)[0] !== 0) throw new Error('Blood failed to render the terminal')
    await consume()
    if (next !== Math.min(last,frames)) throw new Error('Missing frame ' + next)
  }
  if (!readFileSync(frame(0)).equals(readFileSync(frame(frames)))) {
    throw new Error('First and last frame differ')
  }
} finally {
  encode.stdin.end()
}
if ((await encoded)[0] !== 0) throw new Error('Encoding failed')
for (const [name] of renders.slice(0,2)) {
  renameSync(join(dir,name+'.mp4'), join(media,name+'.mp4'))
}
