import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { Organ } from '../public/engine.js'
const map = JSON.parse(readFileSync('public/media/keys.json'))
const terminal = JSON.parse(readFileSync('public/media/terminal.json'))
const errors = []

test.beforeEach(async ({page}) => {
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    window.notes = []
    const Base = window.AudioWorkletNode
    window.AudioWorkletNode = class extends Base {
      constructor(...args) {
        super(...args)
        const post = this.port.postMessage.bind(this.port)
        this.port.postMessage = message => { window.notes.push(message); post(message) }
        const probe = this.context.createAnalyser()
        this.connect(probe)
        window.peak = () => {
          const buf = new Float32Array(2048)
          probe.getFloatTimeDomainData(buf)
          return Math.max(...buf)
        }
      }
    }
  })
})
test.afterEach(() => expect(errors).toEqual([]))

test('Wasm generates stereo sound, tails and water at two device rates', async () => {
  const binary = new WebAssembly.Module(readFileSync('public/organ.wasm'))
  expect(WebAssembly.Module.imports(binary)).toHaveLength(0)
  for (const rate of [44100, 48000]) {
    const pipe = new Organ(binary,rate)
    const peak = frames => {
      let p=0
      for(let i=0;i<frames;i+=128) {
        const out=pipe.render(128)
        for(let j=0;j<256;j++) p=Math.max(p,Math.abs(out[j]))
      }
      return p
    }
    expect(peak(512)).toBe(0)
    pipe.event(['keystroke', 59])
    expect(peak(rate/6)).toBeGreaterThan(.01)
    pipe.event(['strike',0,53,.8])
    expect(peak(rate/2)).toBeGreaterThan(.05)
    for (let i=1;i<17;i++) pipe.event(['strike',i,53+i,1])
    expect(peak(rate)).toBeLessThan(1)
    pipe.event(['allOff'])
    peak(rate*5)
    expect(peak(1024)).toBeLessThan(.001)
    pipe.event(['mix',.68,1,.7])
    expect(peak(rate/2)).toBeGreaterThan(.01)
  }
})

test('organ is the only voice, water and full depth stay on, sustain and octave work', async ({page}) => {
  await page.goto('/')
  await page.keyboard.down('a')
  await page.keyboard.down('d')
  await page.keyboard.down('g')
  await expect.poll(() => page.evaluate(() => window.peak?.() ?? 0)).toBeGreaterThan(.08)
  const messages = () => page.evaluate(()=>window.notes)
  expect((await messages()).find(event=>event[0]==='mix')).toEqual(['mix',1,1,0.74])
  expect((await messages()).filter(e=>e[0]==='strike').map(e=>e[2])).toEqual([53,57,60])
  await page.keyboard.down('Space')
  for (const k of ['a','d','g']) await page.keyboard.up(k)
  expect((await messages()).filter(e=>e[0]==='release')).toHaveLength(0)
  await page.keyboard.up('Space')
  expect((await messages()).filter(e=>e[0]==='release')).toHaveLength(3)
  await page.keyboard.press('x')
  await page.keyboard.down('a')
  expect((await messages()).at(-1)[2]).toBe(65)
})

async function still(page,f) {
  await page.locator('#film').evaluate(async (v,frame) => {
    v.pause()
    await new Promise(resolve => {
      v.addEventListener('seeked',resolve,{once:true})
      v.currentTime=(frame+.05)/24
    })
    // Keep the test shot still when the first touch asks for autoplay.
    v.play=()=>Promise.resolve()
  },f)
  await page.waitForTimeout(95)
}
async function point(page, q) {
  const box=await page.locator('#keys').boundingBox()
  return [box.x+q[14]*box.width/2000,box.y+q[15]*box.height/1000]
}
test('all seventeen keys slide and release at four different film poses', async ({page}) => {
  await page.goto('/')
  await page.waitForFunction(() => document.querySelector('#film').currentTime > .15)
  await page.mouse.click(90,90)
  for(const f of [0,42,80,116]) {
    await still(page,f)
    await page.evaluate(()=>window.notes.length=0)
    for(const [id,q] of map[f].entries()) {
      await page.mouse.move(...await point(page,q))
      if(!id) await page.mouse.down()
    }
    await page.mouse.up()
    const events=await page.evaluate(()=>window.notes)
    expect(events.filter(e=>e[0]==='strike').map(e=>e[1])).toEqual(Array.from({length:17},(_,i)=>i))
    expect(events.filter(e=>e[0]==='release')).toHaveLength(17)
  }
})

test('one looping film, an enabled arrow and separate GitHub and X links', async ({page}) => {
  await page.goto('/')
  await expect(page).toHaveTitle('bloody-crystal-objects')
  await expect(page.locator('body')).toHaveText('nays')
  await expect(page.locator('.signature')).toHaveAttribute('href','https://x.com/nays1_')
  const repo = page.getByRole('link', { name: 'View source on GitHub' })
  await expect(repo).toHaveAttribute('href', 'https://github.com/NAlberti7/bloody-crystal-objects')
  await expect(repo).toHaveAttribute('target', '_blank')
  await expect.poll(() => repo.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('#next')).toBeEnabled()
  await expect(page.locator('video')).toHaveCount(1)
  await expect(page.locator('#film')).toHaveJSProperty('loop', true)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await page.waitForFunction(() => document.querySelector('#film').currentTime > .15)
})

test('portrait playback, touch and responsive framing', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>.15)
  await expect(page.locator('#film')).toHaveAttribute('src',/portrait.mp4/)
  await still(page,0)
  const [x,y]=await point(page,map[0][0])
  const client=await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await expect.poll(()=>page.evaluate(()=>window.notes.some(e=>e[0]==='strike'&&e[1]===0))).toBe(true)
  await page.setViewportSize({width:1024,height:600})
  await expect(page.locator('#film')).toHaveAttribute('src',/pelagic.mp4/)
})

test('switching releases a chord, routes typing to the CRT and restores the organ', async ({page}) => {
  await page.goto('/')
  await page.keyboard.down('a')
  await expect.poll(()=>page.evaluate(()=>window.notes.some(e=>e[0]==='strike'))).toBe(true)
  await page.locator('#next').click()
  await expect(page).toHaveURL(/#computer$/)
  await expect(page.locator('#film')).toHaveAttribute('src', /terminal\.mp4/)
  await page.keyboard.up('a')
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>.05)
  await expect.poll(()=>page.evaluate(()=>window.notes.at(-1)[0])).toBe('allOff')
  await page.keyboard.type('nays')
  await page.keyboard.press('Enter')
  const events = await page.evaluate(()=>window.notes)
  expect(events.filter(e=>e[0]==='keystroke')).toHaveLength(5)
  expect(events.filter(e=>e[0]==='strike')).toHaveLength(1)
  await expect.poll(()=>page.evaluate(()=>{
    const canvas = document.querySelector('#keys')
    return canvas.getContext('2d').getImageData(910,395,370,165).data.some(v=>v>0)
  })).toBe(true)
  await page.keyboard.press('Escape')
  await expect.poll(()=>page.evaluate(()=>{
    const canvas = document.querySelector('#keys')
    return canvas.getContext('2d').getImageData(910,395,370,165).data.some(v=>v>0)
  })).toBe(false)
  await page.locator('#next').click()
  await expect(page.locator('#film')).toHaveAttribute('src', /pelagic\.mp4/)
  await page.keyboard.press('a')
  await expect.poll(()=>page.evaluate(()=>window.notes.at(-1)[0])).toBe('release')
  await page.goBack()
  await expect(page.locator('#film')).toHaveAttribute('src', /terminal\.mp4/)
})

test('every computer switch is reachable and the projection follows the film', async ({page}) => {
  expect(terminal).toHaveLength(144)
  expect(terminal[0][0]).toHaveLength(63)
  expect(terminal[0][1]).not.toEqual(terminal[36][1])
  await page.goto('/#computer')
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>.05)
  await page.mouse.click(22,22)
  await expect.poll(()=>page.evaluate(()=>window.notes.length)).toBeGreaterThan(0)
  for (const f of [0,36,84,122]) {
    await still(page,f)
    await page.evaluate(()=>window.notes.length=0)
    const box=await page.locator('#keys').boundingBox()
    for (const q of terminal[f][0]) {
      const x=box.x+(q[0]+q[4])*box.width/4000
      const y=box.y+(q[1]+q[5])*box.height/2000
      await page.mouse.click(x,y)
    }
    const keys=await page.evaluate(()=>window.notes.filter(e=>e[0]==='keystroke').map(e=>e[1]))
    expect(keys).toEqual(Array.from({length:63},(_,i)=>i))
  }
})

test('a direct mobile link opens the computer and keeps the footer', async ({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/#computer')
  await expect(page.locator('#film')).toHaveAttribute('src', /terminal-portrait\.mp4/)
  await expect(page.locator('body')).toHaveText('nays')
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>.04)
  await still(page,0)
  const q=terminal[0][0][59]
  const box=await page.locator('#keys').boundingBox()
  const x=box.x+(q[0]+q[4])*box.width/4000
  const y=box.y+(q[1]+q[5])*box.height/2000
  const client=await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await expect.poll(()=>page.evaluate(()=>window.notes.some(e=>e[0]==='keystroke'&&e[1]===59))).toBe(true)
  const tube={x:box.x+box.width*.538,y:box.y+box.height*.413}
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tube]})
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await expect(page.locator('.crt-input')).toBeFocused()
  await page.keyboard.insertText('a')
  await expect.poll(()=>page.evaluate(()=>window.notes.at(-1))).toEqual(['keystroke',29])
  await expect(page.locator('.crt-input')).toHaveValue('')
  await page.setViewportSize({width:1024,height:600})
  await expect(page.locator('#film')).toHaveAttribute('src', /media\/terminal\.mp4/)
})
