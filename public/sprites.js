// Hand-coded pixel sprites and tile art. Every visible asset is drawn from these grids or rectangles at runtime.
export const PALETTES = {
  skin: ['#f7cfae', '#d99b68', '#9b623d', '#6b4028'],
  hair: ['#3b2419', '#f3d35c', '#b7472a', '#f7f0dc', '#6b4bc9'],
  eyes: ['#2b75c9', '#2f8d4d', '#5b3822', '#191923'],
  cloth: ['#c92f42', '#1f8a5b', '#2878c9', '#8b4cc9', '#f08a2d', '#f7f0dc']
}

const baseElf = [
'................',
'.....hhhhhh.....',
'....hhhhhhhh....',
'....hssssssh....',
'....ssssssss....',
'....sessses.....',
'....ssssssss....',
'.....ssssss.....',
'......ssss......',
'....cccccccc....',
'...cccccccccc...',
'..acccccccccca..',
'..acccccccccca..',
'...cccccccccc...',
'...ccbbbbbbcc...',
'....bbbbbbbb....',
'....bb....bb....',
'....bb....bb....',
'...kkk....kkk...',
'................'
]
const walkElfA = [
'................',
'.....hhhhhh.....',
'....hhhhhhhh....',
'....hssssssh....',
'....ssssssss....',
'....sessses.....',
'....ssssssss....',
'.....ssssss.....',
'......ssss......',
'....cccccccc....',
'...cccccccccc...',
'..acccccccccca..',
'..acccccccccca..',
'...cccccccccc...',
'...ccbbbbbbcc...',
'....bbbbbbbb....',
'...bbb.....bb...',
'...bb.......bb..',
'..kkk.......kkk.',
'................'
]
const walkElfB = [
'................',
'.....hhhhhh.....',
'....hhhhhhhh....',
'....hssssssh....',
'....ssssssss....',
'....sessses.....',
'....ssssssss....',
'.....ssssss.....',
'......ssss......',
'....cccccccc....',
'...cccccccccc...',
'..acccccccccca..',
'..acccccccccca..',
'...cccccccccc...',
'...ccbbbbbbcc...',
'....bbbbbbbb....',
'....bb.....bbb..',
'...bb........bb.',
'..kkk........kkk',
'................'
]
const dressElf = [
'................',
'.....hhhhhh.....',
'....hhhhhhhh....',
'....hssssssh....',
'....ssssssss....',
'....sessses.....',
'....ssssssss....',
'.....ssssss.....',
'......ssss......',
'....cccccccc....',
'...cccccccccc...',
'..acccccccccca..',
'..acccccccccca..',
'...cccccccccc...',
'...cccccccccc...',
'..cccccccccccc..',
'.cccccccccccccc.',
'...ss......ss...',
'...kk......kk...',
'................'
]

const reindeer = [
'........................',
'..........aa.....aa.....',
'..........aaa...aaa.....',
'........bbbbbbbbbbb.....',
'.......bbbbbbbbbbbbb....',
'......bbbeebbbbeebbb....',
'......bbbbbbbbbbbbbb....',
'....rrbbbbbbbbbbbbbb....',
'...rrrbbbbbbbbbbbbbb....',
'..bbbbbbbbbbbbbbbbbb....',
'.bbbbbbbbbbbbbbbbbbbb...',
'.bbbbbbbbbbbbbbbbbbbb...',
'..bb...bb......bb...bb..',
'..bb...bb......bb...bb..',
'.kkk...kkk....kkk...kkk.',
'........................'
]

const jack = [
'................',
'.....iiiiii.....',
'....iiiiiiii....',
'...iwwiiiiwwi...',
'...iiiiiiiiii...',
'...ibiiiiiibi...',
'....iiiiiiii....',
'.....iiiiii.....',
'....bbbbbbbb....',
'..bbbbbbbbbbbb..',
'.bbbbbbbbbbbbbb.',
'.bbbbbbbbbbbbbb.',
'..bbbbbbbbbbbb..',
'...bbbbbiiibb...',
'....bb....bb....',
'...kkk....kkk...'
]

const santa = [
'................',
'......rrrr......',
'.....rrrrrr.....',
'....wwwwwwww....',
'....ssssssss....',
'....sessses.....',
'....ssssssss....',
'.....wwwwww.....',
'....wwwwwwww....',
'..rrrrrrrrrrrr..',
'.rrrrrrrrrrrrrr.',
'.rrwwrrrrrrwwrr.',
'.rrrrrrrrrrrrrr.',
'..rrrrrrrrrrrr..',
'....bbbbbbbb....',
'....bb....bb....',
'...kkk....kkk...',
'................'
]

const matrices = { baseElf, walkElfA, walkElfB, dressElf, reindeer, jack, santa }
const cache = new Map()

export function matrixCanvas(name, palette, scale = 2) {
  const key = `${name}:${scale}:${JSON.stringify(palette)}`
  if (cache.has(key)) return cache.get(key)
  const matrix = matrices[name]
  const canvas = document.createElement('canvas')
  canvas.width = matrix[0].length * scale
  canvas.height = matrix.length * scale
  const ctx = canvas.getContext('2d')
  matrix.forEach((row, y) => [...row].forEach((ch, x) => {
    const color = palette[ch]
    if (!color) return
    ctx.fillStyle = color
    ctx.fillRect(x * scale, y * scale, scale, scale)
  }))
  cache.set(key, canvas)
  return canvas
}

export function elfPalette(elf) {
  const skin = PALETTES.skin[elf.skin ?? 0]
  const hair = PALETTES.hair[elf.hairColor ?? 0]
  const eye = PALETTES.eyes[elf.eyeColor ?? 0]
  const cloth = PALETTES.cloth[elf.outfitColor ?? 1]
  return { s: skin, h: hair, e: eye, c: cloth, a: skin, b: elf.bottom === 'striped' ? '#f7f0dc' : shade(cloth, -25), k: elf.shoes === 'boots' ? '#2a1b18' : elf.shoes === 'skates' ? '#d9e8ff' : '#7a3024', r: '#c92f42', w: '#fff6ea', i: '#9ee7ff' }
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.max(0, Math.min(255, (n >> 16) + amt))
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt))
  const b = Math.max(0, Math.min(255, (n & 255) + amt))
  return `rgb(${r},${g},${b})`
}

export function drawElf(ctx, x, y, elf = {}, frame = 0, scale = 2) {
  const isDress = elf.clothing === 'dress'
  const sprite = isDress ? 'dressElf' : frame % 3 === 1 ? 'walkElfA' : frame % 3 === 2 ? 'walkElfB' : 'baseElf'
  const img = matrixCanvas(sprite, elfPalette(elf), scale)
  ctx.drawImage(img, Math.round(x), Math.round(y))
  drawHat(ctx, x, y, elf.hat, scale)
  drawAccessory(ctx, x, y, elf.accessory, scale)
}
function drawHat(ctx, x, y, hat = 'none', scale = 2) {
  const u = scale
  ctx.save()
  if (hat === 'santa') {
    ctx.fillStyle = '#c92f42'; ctx.fillRect(x + 4*u, y - 1*u, 8*u, 3*u); ctx.fillRect(x + 8*u, y - 3*u, 5*u, 3*u)
    ctx.fillStyle = '#fff6ea'; ctx.fillRect(x + 4*u, y + 1*u, 9*u, u); ctx.fillRect(x + 12*u, y - 3*u, 2*u, 2*u)
  } else if (hat === 'earmuffs') {
    ctx.fillStyle = '#f7bd3f'; ctx.fillRect(x + 3*u, y + 3*u, 2*u, 3*u); ctx.fillRect(x + 12*u, y + 3*u, 2*u, 3*u); ctx.fillRect(x + 4*u, y + 1*u, 9*u, u)
  } else if (hat === 'crown') {
    ctx.fillStyle = '#f7bd3f'; ctx.fillRect(x + 5*u, y - 1*u, 7*u, 3*u); ctx.fillRect(x + 5*u, y - 2*u, u, u); ctx.fillRect(x + 8*u, y - 3*u, u, 2*u); ctx.fillRect(x + 11*u, y - 2*u, u, u)
  } else if (hat === 'beanie') {
    ctx.fillStyle = '#2878c9'; ctx.fillRect(x + 4*u, y - 1*u, 9*u, 4*u); ctx.fillStyle = '#fff6ea'; ctx.fillRect(x + 4*u, y + 2*u, 9*u, u)
  }
  ctx.restore()
}
function drawAccessory(ctx, x, y, accessory = 'none', scale = 2) {
  const u = scale
  if (accessory === 'scarf') { ctx.fillStyle = '#f7bd3f'; ctx.fillRect(x + 5*u, y + 9*u, 8*u, 2*u); ctx.fillRect(x + 10*u, y + 10*u, 2*u, 5*u) }
  if (accessory === 'glasses') { ctx.fillStyle = '#191923'; ctx.fillRect(x + 4*u, y + 5*u, 3*u, u); ctx.fillRect(x + 9*u, y + 5*u, 3*u, u); ctx.fillRect(x + 7*u, y + 5*u, 2*u, 1) }
  if (accessory === 'bell') { ctx.fillStyle = '#f7bd3f'; ctx.fillRect(x + 7*u, y + 11*u, 3*u, 3*u); ctx.fillStyle = '#7f1731'; ctx.fillRect(x + 8*u, y + 13*u, u, u) }
  if (accessory === 'candy') { ctx.fillStyle = '#fff'; ctx.fillRect(x + 13*u, y + 10*u, u, 6*u); ctx.fillStyle = '#c92f42'; ctx.fillRect(x + 13*u, y + 10*u, u, u); ctx.fillRect(x + 13*u, y + 12*u, u, u); ctx.fillRect(x + 13*u, y + 14*u, u, u) }
}
export function drawReindeer(ctx, x, y, scale = 2, flying = false) {
  const img = matrixCanvas('reindeer', { a: '#c98b4b', b: '#8a5530', e: '#161616', r: '#c92f42', k: '#302018' }, scale)
  ctx.drawImage(img, x, y)
  if (flying) {
    ctx.fillStyle = 'rgba(255,255,255,.65)'
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 8 - i * 8, y + 12 + (i % 2) * 6, 14, 3)
  }
}
export function drawJack(ctx, x, y, scale = 2) { ctx.drawImage(matrixCanvas('jack', { i: '#dffbff', w: '#273a78', b: '#2878c9', k: '#151a35' }, scale), x, y) }
export function drawSanta(ctx, x, y, scale = 2) { ctx.drawImage(matrixCanvas('santa', { r: '#c92f42', w: '#fff6ea', s: '#f7cfae', e: '#191923', b: '#5b3023', k: '#191923' }, scale), x, y) }

export function drawTile(ctx, type, x, y, size = 32, tick = 0) {
  const s = size
  const colors = {
    snow: ['#eef9ff', '#d9effa'], path: ['#c99d62', '#b8894f'], ice: ['#aeeaff', '#8ed8f7'], forest: ['#145f45', '#0f4e38'], peppermint: ['#f4fbff', '#ffdce3'], stone: ['#9aa8bd', '#7f8da5'], wood: ['#a96832', '#8d5528'], water: ['#267fc9', '#1f68ad'], carpet: ['#b82436', '#971c2c'], palace: ['#c5f5ff', '#a7e9ff']
  }[type] || ['#eef9ff', '#d9effa']
  ctx.fillStyle = colors[(x / s + y / s) % 2 ? 0 : 1]
  ctx.fillRect(x, y, s, s)
  if (type === 'snow' && (x * 13 + y * 7) % 5 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 6, y + 7, 3, 3); ctx.fillRect(x + 20, y + 19, 2, 2) }
  if (type === 'path') { ctx.fillStyle = 'rgba(88,54,24,.22)'; ctx.fillRect(x + 2, y + 4, 5, 3); ctx.fillRect(x + 18, y + 20, 8, 3) }
  if (type === 'ice') { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(x + 3, y + 21); ctx.lineTo(x + 16, y + 8); ctx.lineTo(x + 27, y + 13); ctx.stroke() }
  if (type === 'peppermint') { ctx.fillStyle = '#e63e52'; ctx.fillRect(x + ((tick >> 4) % 4), y + 2, 3, s - 4); ctx.fillRect(x + 17, y + 2, 3, s - 4) }
  if (type === 'water') { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + ((tick >> 3) % 12), y + 9, 13, 2); ctx.fillRect(x + 15 - ((tick >> 4) % 10), y + 22, 12, 2) }
}

export function drawTree(ctx, x, y, kind = 'pine', scale = 2) {
  const u = scale
  if (kind === 'peppermint') {
    ctx.fillStyle = '#7b3d22'; ctx.fillRect(x + 10*u, y + 18*u, 4*u, 7*u)
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#fff6ea' : '#d9273f'; ctx.fillRect(x + (8-i)*u, y + (6+i*3)*u, (8+i*2)*u, 3*u) }
    ctx.fillStyle = '#f7bd3f'; ctx.fillRect(x + 11*u, y + 3*u, 2*u, 2*u)
    return
  }
  ctx.fillStyle = '#6b3f21'; ctx.fillRect(x + 10*u, y + 18*u, 4*u, 7*u)
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i ? '#12613e' : '#19784d'; ctx.fillRect(x + (9-i)*u, y + (5+i*4)*u, (6+i*2)*u, 4*u) }
  ctx.fillStyle = '#e7f8ff'; ctx.fillRect(x + 7*u, y + 7*u, 4*u, u); ctx.fillRect(x + 5*u, y + 12*u, 5*u, u)
  ctx.fillStyle = '#f7bd3f'; ctx.fillRect(x + 11*u, y + 2*u, 2*u, 2*u)
}
export function drawBuilding(ctx, kind, x, y, w = 128, h = 96, tick = 0) {
  const palette = {
    cottage: ['#a54432', '#f3c17b', '#6e3c24'], store: ['#2878c9', '#fff6d7', '#173f70'], bakery: ['#e58ab0', '#fff1c7', '#783a5c'], post: ['#c92f42', '#fff6ea', '#6b2026'], factory: ['#6d7387', '#f7bd3f', '#2f3548'], stable: ['#8a5530', '#e5c17f', '#3f281b'], grandstand: ['#722f91', '#f7bd3f', '#321a45'], cabin: ['#794722', '#e1b56a', '#321b10'], mill: ['#a33f35', '#fff6ea', '#472422'], workshed: ['#4f6b87', '#e8f7ff', '#1b2c3e'], palace: ['#9ee7ff', '#f1feff', '#2878c9'], launchpad: ['#53607c', '#f7bd3f', '#1c2333']
  }[kind] || ['#a54432', '#f3c17b', '#6e3c24']
  ctx.fillStyle = palette[2]; ctx.fillRect(x + 6, y + 8, w, h)
  ctx.fillStyle = palette[0]; ctx.fillRect(x, y + 18, w, h - 18)
  ctx.fillStyle = palette[1]; ctx.beginPath(); ctx.moveTo(x - 8, y + 22); ctx.lineTo(x + w/2, y - 14); ctx.lineTo(x + w + 8, y + 22); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y + 18, w + 4, 7)
  ctx.fillStyle = palette[2]; ctx.fillRect(x + w/2 - 13, y + h - 26, 26, 26)
  ctx.fillStyle = '#ffd86e'; ctx.fillRect(x + 15, y + 36, 18, 18); ctx.fillRect(x + w - 33, y + 36, 18, 18)
  ctx.fillStyle = '#251a2f'; ctx.fillRect(x + 23, y + 36, 3, 18); ctx.fillRect(x + 15, y + 44, 18, 3); ctx.fillRect(x + w - 25, y + 36, 3, 18); ctx.fillRect(x + w - 33, y + 44, 18, 3)
  if (kind === 'launchpad') {
    ctx.fillStyle = '#d3d9e8'; ctx.fillRect(x + 16, y + h - 14, w - 32, 9)
    ctx.fillStyle = `hsl(42 100% ${45 + Math.sin(tick/130)*15}%)`; ctx.fillRect(x + w/2 - 5, y + h - 48, 10, 34)
  }
  if (kind === 'mill') {
    ctx.save(); ctx.translate(x + w/2, y + 15); ctx.rotate(tick/700); ctx.fillStyle = '#fff6ea'
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI/2); ctx.fillRect(-4, -45, 8, 42) }
    ctx.restore()
  }
  if (kind === 'palace') {
    ctx.fillStyle = '#e9fdff'; ctx.fillRect(x + 20, y - 4, 18, 22); ctx.fillRect(x + w - 38, y - 4, 18, 22); ctx.fillRect(x + w/2 - 10, y - 22, 20, 40)
  }
  ctx.font = 'bold 12px Courier New'; ctx.textAlign = 'center'
  const label = labelFor(kind), labelWidth = ctx.measureText(label).width + 10
  ctx.fillStyle = 'rgba(37,26,47,.82)'; ctx.fillRect(x + w/2 - labelWidth/2, y + h + 4, labelWidth, 16)
  ctx.fillStyle = '#fff6d7'; ctx.fillText(label, x + w/2, y + h + 15)
}
function labelFor(kind) {
  return { cottage: 'Elf Cottage', store: 'General Store', bakery: "Mrs. Claus' Bakery", post: 'Post Office', factory: 'Toy Factory', stable: 'Reindeer Stables', grandstand: 'Velvet Bell', cabin: 'Log Cabin', mill: 'Old Mill', workshed: 'Sleigh Workshed', palace: 'Ice Palace', launchpad: "Santa's Launchpad" }[kind] || kind
}
export function drawFurniture(ctx, item, x, y, size = 30) {
  ctx.save(); ctx.translate(x, y)
  const s = size / 30
  ctx.scale(s, s)
  if (item === 'tree') drawTree(ctx, 0, -10, 'pine', 1.3)
  else if (item === 'bed') { ctx.fillStyle = '#7b3d22'; ctx.fillRect(2, 8, 27, 17); ctx.fillStyle = '#c92f42'; ctx.fillRect(4, 5, 23, 14); ctx.fillStyle = '#fff'; ctx.fillRect(4, 5, 8, 8) }
  else if (item === 'table') { ctx.fillStyle = '#8a5530'; ctx.fillRect(4, 8, 24, 7); ctx.fillRect(7, 15, 4, 13); ctx.fillRect(21, 15, 4, 13) }
  else if (item === 'fireplace') { ctx.fillStyle = '#7b3d22'; ctx.fillRect(3, 4, 25, 24); ctx.fillStyle = '#251a2f'; ctx.fillRect(8, 11, 15, 15); ctx.fillStyle = '#f08a2d'; ctx.fillRect(11, 16, 9, 9); ctx.fillStyle = '#f7bd3f'; ctx.fillRect(13, 13, 5, 9) }
  else if (item === 'art') { ctx.fillStyle = '#f7bd3f'; ctx.fillRect(4, 4, 23, 21); ctx.fillStyle = '#2878c9'; ctx.fillRect(7, 7, 17, 15); ctx.fillStyle = '#fff'; ctx.fillRect(10, 11, 11, 3) }
  else if (item === 'rug') { ctx.fillStyle = '#c92f42'; ctx.fillRect(1, 9, 29, 13); ctx.fillStyle = '#f7bd3f'; ctx.fillRect(5, 12, 21, 7) }
  else if (item === 'mirror') { ctx.fillStyle = '#f7bd3f'; ctx.fillRect(8, 2, 15, 26); ctx.fillStyle = '#aeeaff'; ctx.fillRect(10, 4, 11, 21); ctx.fillStyle = '#fff'; ctx.fillRect(12, 6, 3, 16) }
  else if (item === 'cocoa') { ctx.fillStyle = '#fff'; ctx.fillRect(8, 9, 15, 15); ctx.fillStyle = '#8a5530'; ctx.fillRect(10, 11, 11, 4); ctx.fillStyle = '#fff'; ctx.fillRect(19, 12, 6, 7) }
  else { ctx.fillStyle = '#f7bd3f'; ctx.fillRect(5, 5, 21, 21) }
  ctx.restore()
}
export function drawOrnament(ctx, x, y, ornament, size = 18) {
  const colors = { red: '#c92f42', gold: '#f7bd3f', blue: '#2878c9', green: '#1f8a5b', purple: '#8b4cc9', white: '#fff6ea' }
  ctx.fillStyle = colors[ornament?.color] || ornament?.color || '#f7bd3f'
  if (ornament?.shape === 'star') {
    ctx.beginPath(); ctx.moveTo(x + size/2, y); ctx.lineTo(x + size*.65, y + size*.35); ctx.lineTo(x + size, y + size*.38); ctx.lineTo(x + size*.72, y + size*.61); ctx.lineTo(x + size*.82, y + size); ctx.lineTo(x + size/2, y + size*.76); ctx.lineTo(x + size*.18, y + size); ctx.lineTo(x + size*.28, y + size*.61); ctx.lineTo(x, y + size*.38); ctx.lineTo(x + size*.35, y + size*.35); ctx.closePath(); ctx.fill()
  } else if (ornament?.shape === 'cane') {
    ctx.fillRect(x + size*.35, y + size*.2, size*.28, size*.75); ctx.fillRect(x + size*.35, y + size*.2, size*.5, size*.22)
    ctx.fillStyle = '#fff'; ctx.fillRect(x + size*.43, y + size*.2, size*.08, size*.75)
  } else {
    ctx.beginPath(); ctx.arc(x + size/2, y + size/2, size/2, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + size*.32, y + size*.2, size*.16, size*.35)
  }
}
