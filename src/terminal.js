// Row order follows the switches exported by project_terminal in Blood.
const keycaps = [
  'Escape', ...'1234567890-=', 'Backspace',
  'Tab', ...'qwertyuiop[]', '\\',
  'CapsLock', ..."asdfghjkl;'#", 'Enter',
  'Shift', ...'zxcvbnm,./?!', 'Shift',
  'Escape', '(', ')', ' ', '<', '>', 'Enter'
]

export function physicalKey(event) {
  if (event.key === 'Tab') return -1
  if (event.code === 'ShiftRight') return 55
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  const index = keycaps.indexOf(key)
  if (index >= 0) return index
  // Map shifted punctuation to the underlying switch, keeping the typed glyph.
  const symbol = '~!@#$%^&*()_+'.indexOf(key)
  if (symbol > 0) return symbol
  return key.length === 1 ? 40 : -1
}

export function terminal(input) {
  // Keep the editor empty. Its only job is to receive mobile input events.
  const editor = document.createElement('textarea')
  editor.className = 'crt-input'
  editor.autocomplete = 'off'
  editor.autocapitalize = 'off'
  editor.spellcheck = false
  editor.tabIndex = -1
  editor.setAttribute('aria-label', 'Type on the glass computer')
  editor.addEventListener('blur', () => editor.remove())
  editor.addEventListener('input', event => {
    if (event.isComposing) return
    if (event.inputType === 'deleteContentBackward') input('Backspace')
    else if (event.inputType === 'insertLineBreak') input('Enter')
    else for (const char of editor.value.slice(-46)) input(char === '\n' ? 'Enter' : char)
    editor.value = ''
  })
  function focus() {
    if (!editor.isConnected) document.body.append(editor)
    editor.focus({ preventScroll: true })
  }
  let buffer = ''
  let caps = false
  let shift = false
  function type(id, typed) {
    let key = typed ?? keycaps[id]
    if (key === 'Escape') buffer = ''
    else if (key === 'Backspace') buffer = buffer.slice(0, -1)
    else if (key === 'Enter') buffer += '\n'
    else if (key === 'Tab') buffer += '  '
    else if (key === 'CapsLock') caps = !caps
    else if (key === 'Shift' && typed === undefined) shift = !shift
    else if (key.length === 1) {
      if (typed === undefined && caps !== shift) key = key.toUpperCase()
      buffer += key
      shift = false
    }
    buffer = buffer.slice(-69)
  }
  function draw(ctx, face, frame) {
    if (!buffer) return
    const [x,y,x1,y1,x2,y2] = face
    const lines = buffer.split('\n').flatMap(line => line.match(/.{1,23}/g) || ['']).slice(-2)
    ctx.save()
    // Project two rows of phosphor onto the lower part of the moving CRT.
    ctx.setTransform((x1-x)/226, (y1-y)/226, (x2-x)/46, (y2-y)/46, x, y)
    ctx.globalCompositeOperation = 'screen'
    ctx.font = 'bold 15px monospace'
    ctx.fillStyle = 'rgba(87, 201, 206, .70)'
    ctx.shadowColor = '#58cbd2'
    ctx.shadowBlur = 5
    for (const [line, text] of lines.entries()) ctx.fillText(text, 0, 16+line*20)
    if (frame % 24 < 14) ctx.fillRect(ctx.measureText(lines.at(-1)).width+1, 17+(lines.length-1)*20, 8, 2)
    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgba(97, 202, 212, .046)'
    for (let i = 0; i<42; i+=2) ctx.fillRect(0, i, 222, 1)
    ctx.restore()
  }
  return { type, draw, focus, clear() {
    editor.blur()
    editor.value = ''
    buffer = ''
    caps = shift = false
  } }
}
