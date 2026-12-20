// Draw the pencil pass from the actual illustration. The two passes share
// identical pixel coordinates so the eyes and hair stay fixed as paint lands.
function pencilPass(source) {
  const { width: size } = source
  const sheet = source.cloneNode()
  const ctx = sheet.getContext('2d')
  ctx.drawImage(source, 0, 0)
  const frame = ctx.getImageData(0, 0, size, size)
  const px = frame.data
  const light = new Float32Array(size * size)
  for (let i = 0; i < light.length; i++) {
    light[i] = px[i * 4] * .3 + px[i * 4 + 1] * .6 + px[i * 4 + 2] * .1
  }
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x
      if (!px[i * 4 + 3]) continue
      const dx = light[i + 1] - light[i - 1]
      const dy = light[i + size] - light[i - size]
      const edge = Math.min(150, Math.sqrt(dx * dx + dy * dy) * 1.85)
      const shade = 1 - light[i] / 255
      const hatch = (x + y * 1.3 + Math.sin(y / 14) * 3) % 7 < 1.8 ? 42 : 0
      const grain = Math.random() * 17
      const ink = 238 - edge - shade * (112 + hatch) - grain
      px[i * 4] = ink + 3
      px[i * 4 + 1] = ink + 1
      px[i * 4 + 2] = ink
    }
  }
  ctx.putImageData(frame, 0, 0)
  return sheet
}

export function portraitPainter(root) {
  const image = root.querySelector('img')
  const canvas = root.querySelector('canvas')
  const size = Math.min(880, Math.max(560, Math.ceil(innerWidth * 1.8)))
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const color = canvas.cloneNode()
  const mask = canvas.cloneNode()
  const brush = mask.getContext('2d')
  let pencil
  let last = -1
  let pass = 0
  const rows = 7
  const row = size / rows
  const bristles = Array.from({ length: 112 }, (_, i) => ({
    y: (i / 111 - .5) * row * 1.37,
    offset: Math.random() * 34,
    width: 1.5 + Math.random() * 3
  }))
  function position(stroke, t) {
    const x = (stroke % 2 ? 1 - t : t) * (size + 80) - 40
    const y = row * (stroke + .5) + (size / 2 - x) * .095 + 7 * Math.sin(x / 105 + stroke)
    return [x, y]
  }
  function reset() {
    last = -1
    pass = 0
    root.classList.remove('painting')
    brush.clearRect(0, 0, size, size)
  }
  function draw(t) {
    if (!image.naturalWidth || t >= 1) { reset(); return }
    if (!pencil) {
      color.getContext('2d').drawImage(image, 0, 0, size, size)
      pencil = pencilPass(color)
    }
    root.classList.add('painting')
    if (t >= .45 && !pass) {
      pass = 1
      last = -1
      brush.clearRect(0, 0, size, size)
    }
    const progress = pass ? (t - .45) / .55 : t / .45
    const end = Math.min(rows - .0001, progress * rows)
    // Paint all intervening points even if the frame rate drops.
    let prev = Math.max(0, last)
    while (prev < end) {
      const stroke = Math.floor(prev)
      const next = Math.min(end, prev + .055, stroke + 1)
      const [x, y] = position(stroke, prev - stroke)
      const [a, b] = position(stroke, next - stroke)
      for (const hair of bristles) {
        const dx = hair.offset * (stroke % 2 ? -1 : 1)
        brush.beginPath()
        brush.lineWidth = hair.width
        brush.moveTo(x + dx, y + hair.y)
        brush.lineTo(a + dx, b + hair.y)
        brush.stroke()
      }
      prev = next
    }
    last = end
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(mask, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.drawImage(pass ? color : pencil, 0, 0)
    ctx.globalCompositeOperation = 'destination-over'
    if (pass) ctx.drawImage(pencil, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    const [x, y] = position(Math.floor(end), end % 1)
    const r = canvas.getBoundingClientRect()
    return [r.left + x / size * r.width, r.top + y / size * r.height]
  }
  return { draw, reset }
}
