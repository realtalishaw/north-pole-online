import { PALETTES, drawElf, drawReindeer, drawJack, drawSanta, drawTile, drawTree, drawBuilding, drawFurniture, drawOrnament } from './sprites.js'
import { sounds } from './audio.js'
import { startMinigame } from './minigames.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#game')
const ctx = canvas.getContext('2d')
ctx.imageSmoothingEnabled = false

const TILE = 32, W = 30, H = 20
const optionData = {
  skin: [0,1,2,3], hairColor: [0,1,2,3,4], eyeColor: [0,1,2,3],
  clothing: ['separates','dress'], outfitColor: [0,1,2,3,4,5], bottom: ['plain','striped','buttons'], shoes: ['boots','curl-toes','skates'], hat: ['none','santa','earmuffs','beanie','crown'], accessory: ['none','scarf','glasses','bell','candy']
}
const landNames = { village: 'North Pole Village', peppermint: 'Peppermint Woods', frost: 'Frost Pass', ice: 'Ice Palace' }
const landOrder = { village: { east: 'peppermint', north: 'frost' }, peppermint: { west: 'village', north: 'frost' }, frost: { south: 'village', west: 'ice' }, ice: { east: 'frost' } }
const game = {
  token: localStorage.getItem('npo-token'), user: null, elf: null, land: 'village', x: 470, y: 280, frame: 0,
  keys: {}, players: new Map(), ws: null, wsOpen: false, modalCleanup: null, lastSave: 0, lastNet: 0, world: { cottages: [], ornaments: [] }, interaction: null
}

function defaultElf() { return { skin: 0, hairColor: 1, eyeColor: 0, clothing: 'separates', outfitColor: 1, bottom: 'plain', shoes: 'boots', hat: 'santa', accessory: 'scarf' } }
function toast(text, ms = 2600) { const t = $('#toast'); t.textContent = text; t.classList.remove('hidden'); clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.add('hidden'), ms) }
async function api(path, options = {}) {
  const res = await fetch(path, { ...options, headers: { 'content-type': 'application/json', 'x-session-token': game.token || '', ...(options.headers || {}) } })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Server error')
  return data
}
function state() { return game.user?.state || {} }
function setState(patch) { game.user.state = { ...(game.user.state || {}), ...patch }; updateHud(); queueSave() }
function coins() { return game.user?.coins || 0 }
function addCoins(n) { game.user.coins = Math.max(0, (game.user.coins || 0) + Math.floor(n)); updateHud(); queueSave() }
function saveNow() {
  clearTimeout(game.saveTimer); game.saveTimer = null
  game.lastSave = Date.now()
  api('/api/save', { method: 'POST', body: JSON.stringify({ elf: game.elf, coins: game.user.coins, xp: game.user.xp, state: game.user.state }) }).catch(() => toast('Offline progress kept locally until reconnect.'))
}
function queueSave(immediate = false) {
  const wait = 2500 - (Date.now() - game.lastSave)
  if (immediate || wait <= 0) return saveNow()
  if (!game.saveTimer) game.saveTimer = setTimeout(saveNow, wait)
}

function buildCreator(container, initial = defaultElf(), onDone = null) {
  const elf = { ...initial }
  container.innerHTML = ''
  const preview = document.createElement('canvas')
  preview.width = 160; preview.height = 200; preview.className = 'creator-preview'
  const pctx = preview.getContext('2d'); pctx.imageSmoothingEnabled = false
  function paint() {
    pctx.clearRect(0,0,160,200); pctx.fillStyle = '#9ee7ff'; pctx.fillRect(0,0,160,200); pctx.fillStyle = '#fff'; pctx.fillRect(0,160,160,40)
    drawElf(pctx, 48, 42, elf, Math.floor(performance.now()/200)%3, 4)
    requestAnimationFrame(() => { if (preview.isConnected) paint() })
  }
  container.appendChild(preview); paint()
  const rows = [
    ['Skin', 'skin', PALETTES.skin], ['Hair', 'hairColor', PALETTES.hair], ['Eyes', 'eyeColor', PALETTES.eyes], ['Outfit color', 'outfitColor', PALETTES.cloth]
  ]
  for (const [label, key, colors] of rows) {
    const row = document.createElement('div'); row.className = 'option-row'; row.innerHTML = `<strong>${label}</strong>`
    const sw = document.createElement('div'); sw.className = 'swatches'
    colors.forEach((color, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.style.background = color; b.onclick = () => { elf[key] = i; sync() }; sw.appendChild(b) })
    row.appendChild(sw); container.appendChild(row)
  }
  for (const [label, key] of [['Style','clothing'],['Bottom','bottom'],['Shoes','shoes'],['Hat','hat'],['Accessory','accessory']]) {
    const row = document.createElement('div'); row.className = 'option-row'; row.innerHTML = `<strong>${label}</strong>`
    const list = document.createElement('div'); list.className = 'choice-list'
    for (const value of optionData[key]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = value; b.onclick = () => { elf[key] = value; sync() }; list.appendChild(b) }
    row.appendChild(list); container.appendChild(row)
  }
  const done = document.createElement('button'); done.type = 'button'; done.textContent = onDone ? 'Save appearance' : 'Create elf account'; done.style.marginTop = '12px'
  done.onclick = () => onDone ? onDone(elf) : signup(elf)
  container.appendChild(done)
  function sync() {
    container.querySelectorAll('.option-row').forEach(row => {
      const label = row.querySelector('strong')?.textContent
      const key = { Skin:'skin', Hair:'hairColor', Eyes:'eyeColor', 'Outfit color':'outfitColor', Style:'clothing', Bottom:'bottom', Shoes:'shoes', Hat:'hat', Accessory:'accessory' }[label]
      if (!key) return
      row.querySelectorAll('.swatch,.choice').forEach((b, i) => {
        const val = optionData[key]?.[i] ?? i
        b.classList.toggle('selected', elf[key] === val || elf[key] === i)
      })
    })
  }
  sync()
  return elf
}

async function signup(elf) {
  try {
    sounds.music()
    const username = $('#new-username').value.trim()
    const password = $('#new-password').value
    const data = await api('/api/signup', { method: 'POST', body: JSON.stringify({ username, password, elf }) })
    enterGame(data)
  } catch (e) { toast(e.message) }
}
$('#login-form').onsubmit = async (e) => {
  e.preventDefault(); sounds.music()
  const fd = new FormData(e.target)
  try { enterGame(await api('/api/login', { method: 'POST', body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') }) })) }
  catch (err) { toast(err.message) }
}

async function resume() {
  if (!game.token) return
  try { const data = await api('/api/profile'); enterGame({ token: game.token, user: data.user }) } catch { localStorage.removeItem('npo-token') }
}
function enterGame(data) {
  game.token = data.token; game.user = data.user; game.elf = data.user.elf || defaultElf(); game.user.state ||= {}
  localStorage.setItem('npo-token', game.token)
  $('#auth-screen').classList.add('hidden'); $('#game-screen').classList.remove('hidden')
  updateHud(); connectWs(); loadWorld()
  if ((game.user.state.questStep || 0) === 0) setTimeout(() => toast('A letter from Bernard: meet the head elf in Christmas Square for your first job.', 6000), 600)
}
function updateHud() {
  $('#hud-name').textContent = game.user?.username || ''
  $('#hud-address').textContent = game.user?.address || ''
  $('#hud-coins').textContent = coins()
  $('#hud-land').textContent = landNames[game.land]
  $('#hud-quest').textContent = questLabel()
}
function questLabel() {
  return ['Meet Bernard', 'Collect cookies', 'Deliver cookies', 'Ask stables about horseshoe', 'Ask at Velvet Bell', 'Ring bells for Snowball', 'Race Tinker', 'Find key or invitation', 'Rescue Santa', 'Christmas saved!'][state().questStep || 0]
}

function connectWs() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  game.ws = new WebSocket(`${proto}://${location.host}/ws`)
  game.ws.onopen = () => { game.wsOpen = true; sendWs({ type: 'hello', token: game.token, username: game.user.username, elf: game.elf, land: game.land, x: game.x, y: game.y }) }
  game.ws.onclose = () => { game.wsOpen = false; setTimeout(() => game.user && connectWs(), 2500) }
  game.ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.type === 'welcome') { game.players.clear(); for (const p of msg.players) if (p.username !== game.user.username) game.players.set(p.id, p); renderOnline() }
    if (msg.type === 'player-joined' || msg.type === 'player-move') { if (msg.player.username !== game.user.username) game.players.set(msg.player.id, msg.player); renderOnline() }
    if (msg.type === 'player-left') { game.players.delete(msg.id); renderOnline() }
    if (msg.type === 'chat') addChat(msg.from, msg.text)
    if (msg.type === 'race-state') {
      game.raceStates ||= {}
      game.raceStates[msg.username] = { progress: msg.progress || 0, finished: !!msg.finished, at: Date.now() }
      if (msg.finished) addChat('Race announcer', `${msg.username} finished the sleigh race!`)
    }
  }
}
function sendWs(obj) { if (game.wsOpen) game.ws.send(JSON.stringify(obj)) }
function renderOnline() { $('#online-list').innerHTML = `<strong>Elves here</strong><br>${['you', ...[...game.players.values()].map(p=>p.username)].map(escapeHtml).join('<br>')}` }
function addChat(from, text) { const d = document.createElement('div'); d.className = 'chat-line'; d.innerHTML = `<strong>${escapeHtml(from)}:</strong> ${escapeHtml(text)}`; $('#chat-log').prepend(d) }
function escapeHtml(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) }
$('#chat-form').onsubmit = (e) => { e.preventDefault(); const input = $('#chat-input'); if (!input.value.trim()) return; sendWs({ type:'chat', text: input.value }); addChat(game.user.username, input.value); input.value = '' }

function makeLand(name) {
  const grid = Array.from({length:H},()=>Array.from({length:W},()=> name === 'peppermint' ? 'peppermint' : name === 'ice' ? 'palace' : 'snow'))
  const objects = [], npcs = [], trees = []
  const pathV = name === 'village' ? 14 : 15, pathH = name === 'frost' ? 12 : 10
  for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
    if (Math.abs(x-pathV) <= 1 || Math.abs(y-pathH) <= 1) grid[y][x] = 'path'
    if (name === 'frost' && y >= 12 && x > 3) grid[y][x] = 'ice'
    if (name === 'peppermint' && x >= 4 && x <= 10 && y >= 4 && y <= 9) grid[y][x] = 'ice'
    if (name === 'ice' && (x+y)%5===0) grid[y][x] = 'ice'
  }
  for (let x=0;x<W;x++) for (const y of [0,H-1]) if (Math.abs(x-pathV)>2) { grid[y][x] = name === 'peppermint' ? 'forest' : 'snow'; if ((x+y)%2===0) trees.push({x:x*TILE,y:y*TILE,kind:name==='peppermint'?'peppermint':'pine'}) }
  for (let y=0;y<H;y++) for (const x of [0,W-1]) if (Math.abs(y-pathH)>2 && (x+y)%2===0) trees.push({x:x*TILE,y:y*TILE,kind:name==='peppermint'?'peppermint':'pine'})
  const add = (type, kind, x, y, w=110, h=86, label='') => objects.push({ type, kind, x, y, w, h, label, solid: true })
  const npc = (id, x, y, elf) => npcs.push({ id, x, y, elf })
  if (name === 'village') {
    add('cottage','cottage',55,55,116,92,'Your cottage')
    add('cottage2','cottage',55,185,100,78,'102 Candy Cane Lane')
    add('cottage3','cottage',185,55,100,78,'417 Tinsel Terrace')
    add('store','store',330,45,130,92)
    add('stable','stable',735,60,145,92)
    add('grandstand','grandstand',620,170,140,94)
    add('post','post',75,330,135,92)
    add('factory','factory',360,390,155,100)
    add('bakery','bakery',620,360,135,92)
    add('launchpad','launchpad',790,470,135,90)
    npc('bernard',470,245,{skin:0,hairColor:3,eyeColor:2,clothing:'separates',outfitColor:0,hat:'santa',accessory:'bell'})
    npc('snowball',530,240,{skin:1,hairColor:1,eyeColor:0,clothing:'dress',outfitColor:2,hat:'earmuffs',accessory:'scarf'})
    npc('bartender',680,290,{skin:2,hairColor:0,eyeColor:3,clothing:'separates',outfitColor:5,hat:'none',accessory:'glasses'})
  } else if (name === 'peppermint') {
    add('cabin','cabin',85,350,140,92)
    add('mill','mill',610,90,150,105)
    add('launchpad','launchpad',765,470,135,90)
    npc('patty',650,230,{skin:0,hairColor:2,eyeColor:1,clothing:'dress',outfitColor:4,hat:'beanie',accessory:'candy'})
    npc('tinker',270,390,{skin:1,hairColor:4,eyeColor:3,clothing:'separates',outfitColor:3,hat:'crown',accessory:'bell'})
  } else if (name === 'frost') {
    add('workshed','workshed',100,80,155,100)
    add('trail','launchpad',520,350,190,95,'Frost Pass Trail')
    add('launchpad','launchpad',775,70,135,90)
    npc('bernard',290,180,{skin:0,hairColor:3,eyeColor:2,clothing:'separates',outfitColor:0,hat:'santa'})
  } else {
    add('palace','palace',360,80,220,145)
    add('launchpad','launchpad',765,470,135,90)
    npc('jackfrost',470,300,{skin:0,hairColor:3,eyeColor:0,clothing:'separates',outfitColor:2,hat:'crown'})
  }
  return { grid, objects, npcs, trees }
}
const lands = Object.fromEntries(Object.keys(landNames).map(k => [k, makeLand(k)]))
function collisionAt(nx, ny) {
  if (nx < 0 || ny < 0 || nx > canvas.width - 30 || ny > canvas.height - 38) return true
  const tx = Math.floor((nx+14)/TILE), ty = Math.floor((ny+34)/TILE)
  const tile = lands[game.land].grid[ty]?.[tx]
  if (tile === 'forest' || tile === 'water') return true
  for (const o of lands[game.land].objects) {
    if (!o.solid) continue
    const door = { x: o.x + o.w/2 - 18, y: o.y + o.h - 12, w: 36, h: 22 }
    if (nx+20 > door.x && nx < door.x+door.w && ny+35 > door.y && ny < door.y+door.h) continue
    if (nx+20 > o.x && nx < o.x+o.w && ny+35 > o.y+15 && ny < o.y+o.h) return true
  }
  return false
}

function drawWorld(t) {
  const land = lands[game.land]
  for (let y=0;y<H;y++) for (let x=0;x<W;x++) drawTile(ctx, land.grid[y][x], x*TILE, y*TILE, TILE, t)
  for (const tr of land.trees) drawTree(ctx, tr.x, tr.y, tr.kind, 1.4)
  if (game.land === 'village') drawSquare(t)
  if (game.land === 'peppermint') drawPond(t)
  for (const o of land.objects) drawBuilding(ctx, o.kind, o.x, o.y, o.w, o.h, t)
  if (game.land === 'village') {
    drawReindeer(ctx, 770, 168, 2.2)
    drawParkedSleigh(ctx, 812, 520, t)
  }
  for (const npc of land.npcs) {
    if (npc.id === 'jackfrost') drawJack(ctx,npc.x,npc.y,2)
    else drawElf(ctx,npc.x,npc.y,npc.elf,Math.floor(t/240)%3,2)
    label(npc.x+15,npc.y-6,npcName(npc.id))
  }
  for (const p of game.players.values()) {
    if (p.land !== game.land) continue
    drawElf(ctx,p.x,p.y,p.elf || {},Math.floor(t/240)%3,2)
    label(p.x+15,p.y-6,p.username)
  }
  drawElf(ctx,game.x,game.y,game.elf,game.frame,2)
  label(game.x+15,game.y-6,game.user.username)
  drawSnow(t)
  game.interaction = nearestInteraction()
  if (game.interaction) {
    ctx.fillStyle='rgba(255,246,215,.95)';ctx.fillRect(280,595,400,32);ctx.strokeStyle='#251a2f';ctx.strokeRect(280,595,400,32)
    ctx.fillStyle='#251a2f';ctx.font='16px Courier New';ctx.textAlign='center';ctx.fillText(`E: ${game.interaction.label}`,480,616);ctx.textAlign='left'
  }
}
function drawParkedSleigh(x,y,t) {
  ctx.fillStyle='#c92f42';ctx.fillRect(x,y+28,92,28);ctx.fillRect(x+18,y+5,48,32)
  ctx.fillStyle='#f7bd3f';ctx.fillRect(x+4,y+18,78,6);ctx.fillRect(x-5,y+55,108,7)
  ctx.fillStyle='#fff6ea';ctx.fillRect(x+28,y+10,12,12);ctx.fillRect(x+45,y+10,12,12)
  ctx.fillStyle=`hsl(42 100% ${55+Math.sin(t/180)*18}%)`;ctx.fillRect(x+62,y-4,8,14)
}
function drawSnow(t) {
  ctx.fillStyle='rgba(255,255,255,.78)'
  for(let i=0;i<70;i++){
    const x=(i*137 + Math.sin(i*17)*31 + t/(28+i%7))%990-15
    const y=(i*89 + t/(18+i%5))%650-5
    const s=1+(i%3)
    ctx.fillRect(x,y,s,s)
  }
}
function label(x,y,text) { ctx.font='bold 12px Courier New'; const w=ctx.measureText(text).width+8; ctx.fillStyle='rgba(255,246,215,.88)';ctx.fillRect(x-w/2,y-13,w,15);ctx.fillStyle='#251a2f';ctx.textAlign='center';ctx.fillText(text,x,y);ctx.textAlign='left' }
function drawSquare(t) {
  const x=462,y=175
  drawTree(ctx,x,y,'pine',3)
  const ornaments=game.world.ornaments.slice(-16)
  ornaments.forEach((o,i)=>drawOrnament(ctx,x+20+(i%4)*20,y+18+Math.floor(i/4)*17,o,12))
  const lightColors=['#c92f42','#f7bd3f','#2878c9','#fff6ea']
  for(let i=0;i<18;i++){
    ctx.fillStyle=lightColors[(i+Math.floor(t/300))%lightColors.length]
    ctx.fillRect(x+12+(i%5)*11+Math.floor(i/5)*4,y+20+i*2,3,3)
  }
  for (let i=0;i<3;i++) { ctx.fillStyle='#f7bd3f';ctx.beginPath();ctx.arc(420+i*70,300,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7f1731';ctx.fillRect(418+i*70,310,4,8) }
  ctx.fillStyle='#fff6d7';ctx.font='13px Courier New';ctx.fillText('3 Bells of Christmas Square',390,330)
}
function drawPond(t) { ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=4;ctx.strokeRect(128,128,224,160);ctx.fillStyle='rgba(255,255,255,.45)';ctx.fillRect(150+(t/30%90),180,100,4) }
function npcName(id) { return { bernard:'Bernard', snowball:'Snowball', bartender:'Bartender', patty:'Patty', tinker:'Tinker', jackfrost:'Jack Frost', mrsclaus:'Mrs. Claus', stablehand:'Stable Hand', santa:'Santa' }[id] || id }
function nearestInteraction() {
  const px=game.x+16,py=game.y+24,land=lands[game.land]
  for (const npc of land.npcs) if (Math.hypot(px-(npc.x+16),py-(npc.y+25))<55) return { kind:'npc', id:npc.id, label:`Talk to ${npcName(npc.id)}` }
  for (const o of land.objects) {
    const cx=o.x+o.w/2,cy=o.y+o.h
    if (Math.hypot(px-cx,py-cy)<72) return { kind:o.type, label:interactionLabel(o.type) }
  }
  if (game.land==='village' && Math.hypot(px-480,py-250)<80) return { kind:'tree', label:'Visit the Christmas tree' }
  if (game.land==='peppermint' && px>128&&px<352&&py>128&&py<288) return { kind:'pond', label:'Ice skate on Frozen Pond' }
  return null
}
function interactionLabel(type) {
  return { cottage:'Enter your cottage', cottage2:'Visit elf cottage', cottage3:'Visit elf cottage', store:'Shop at General Store', stable:'Visit Reindeer Stables', grandstand:'Enter the Velvet Bell', post:'Enter Post Office', factory:'Enter Toy Factory', bakery:'Enter Bakery', launchpad:'Use Santa\'s Launchpad', cabin:'Enter Peppermint Log Cabin', mill:'Help at Old Mill', workshed:'Open Sleigh Workshed', trail:'Race on Frost Pass Trail', palace:'Enter Ice Palace' }[type] || `Use ${type}`
}

function gameLoop(t) {
  if (!game.user) { requestAnimationFrame(gameLoop); return }
  const speed = game.keys.ShiftLeft || game.keys.ShiftRight ? 3.2 : 2.15
  let moved=false,nx=game.x,ny=game.y
  if (game.keys.ArrowLeft||game.keys.KeyA) nx-=speed
  if (game.keys.ArrowRight||game.keys.KeyD) nx+=speed
  if (game.keys.ArrowUp||game.keys.KeyW) ny-=speed
  if (game.keys.ArrowDown||game.keys.KeyS) ny+=speed
  if ((nx!==game.x||ny!==game.y)&&!modalOpen()) {
    if (!collisionAt(nx,game.y)) game.x=nx
    if (!collisionAt(game.x,ny)) game.y=ny
    moved=true; game.frame=Math.floor(t/160)%3
    if (Math.floor(t/280)%2===0) sounds.sfx('step')
    if (t-game.lastNet>120) { game.lastNet=t; sendWs({type:'move',x:game.x,y:game.y,land:game.land,action:'walk'}) }
  } else game.frame=0
  checkEdges()
  ctx.clearRect(0,0,canvas.width,canvas.height)
  drawWorld(t)
  requestAnimationFrame(gameLoop)
}
function modalOpen() { return !$('#modal').classList.contains('hidden') }
function checkEdges() {
  const rel = landOrder[game.land]
  if (game.x > 920 && rel.east) travel(rel.east, 35, game.y, 'walk')
  else if (game.x < 20 && rel.west) travel(rel.west, 900, game.y, 'walk')
  else if (game.y < 20 && rel.north) travel(rel.north, game.x, 570, 'walk')
  else if (game.y > 590 && rel.south) travel(rel.south, game.x, 40, 'walk')
}
function openSpot(x, y) {
  if (!collisionAt(x, y)) return { x, y }
  let best = null, bestDistance = Infinity
  for (let yy = 40; yy <= 560; yy += 16) for (let xx = 30; xx <= 900; xx += 16) {
    if (collisionAt(xx, yy)) continue
    const distance = (xx-x)**2 + (yy-y)**2
    if (distance < bestDistance) { best = { x: xx, y: yy }; bestDistance = distance }
  }
  return best || { x: 470, y: 300 }
}
function travel(land, x=470,y=300,mode='launchpad') {
  if (land==='ice' && !state().canEnterPalace && mode !== 'walk') toast('The Ice Palace route is locked. Find a key or invitation first.')
  game.land=land
  const open = openSpot(x, y)
  game.x=open.x; game.y=open.y; updateHud(); sounds.sfx(mode==='walk'?'step':'race'); sendWs({type:'move',x:game.x,y:game.y,land,action:mode})
}
window.addEventListener('keydown',e=>{
  game.keys[e.code]=true
  if(e.code==='KeyE'&&!modalOpen()&&game.interaction) interact(game.interaction)
  if(e.code==='KeyM'&&!modalOpen()) openMap(false)
})
window.addEventListener('keyup',e=>delete game.keys[e.code])

function openModal(title, contentNode) {
  closeModal()
  const modal=$('#modal'),card=document.createElement('div');card.className='modal-card'
  const head=document.createElement('div');head.className='modal-head';head.innerHTML=`<h2>${title}</h2>`
  const close=document.createElement('button');close.textContent='Close';close.onclick=closeModal;head.appendChild(close)
  card.append(head,contentNode);modal.innerHTML='';modal.appendChild(card);modal.classList.remove('hidden')
  return card
}
function closeModal() { if(game.modalCleanup){game.modalCleanup();game.modalCleanup=null}; $('#modal').classList.add('hidden'); $('#modal').innerHTML='' }
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()})

function interact(hit) {
  sounds.sfx('door')
  if (hit.kind==='npc') return openNpc(hit.id)
  const actions={
    cottage:openCottage, store:openStore, tree:openTree, grandstand:openGrandstand, post:openPost, factory:openFactory, bakery:openBakery, stable:openStable, launchpad:()=>openMap(true), pond:()=>launchGame('skating'), cabin:()=>launchGame('logs'), mill:openMill, workshed:()=>launchGame('sleigh'), trail:()=>launchGame('race'), palace:openPalace, cottage2:openNeighbor, cottage3:openNeighbor
  }
  ;(actions[hit.kind]||openNeighbor)()
}
function launchGame(type) {
  const wrap=document.createElement('div')
  openModal(minigameTitle(type),wrap)
  game.modalCleanup=startMinigame(type,wrap,result=>finishMinigame(type,result),{
    reindeerXp:state().reindeerXp||0,
    sleigh:state().sleigh,
    coins:coins(),
    racers:()=>game.raceStates||{},
    reportRace:(progress,finished=false)=>sendWs({type:'race-state',progress,finished,lane:game.land})
  })
}
function minigameTitle(type){return{care:'Reindeer Care',flight:'Reindeer Flying Lesson',cocoa:'Cocoa Stand Shift',mail:'Mail Sorting',toys:'Toy Factory Conveyor',cookies:'Cookie Decorating',skating:'Frozen Pond Skating',logs:'Log Chopping',candy:'Old Mill Candy Crush',sleigh:'Sleigh Workshed',race:'Frost Pass Race',maze:'Ice Palace Maze'}[type]}
function finishMinigame(type,result) {
  closeModal()
  if(result.coins)addCoins(result.coins)
  if(result.xp||result.unlockedFlight)setState({reindeerXp:Math.max(result.xp||0,state().reindeerXp||0),unlockedFlight:state().unlockedFlight||!!result.unlockedFlight})
  if(result.sleigh&&coins()>=0)setState({sleigh:result.sleigh})
  if(result.santaSaved)setState({questStep:9,santaSaved:true,clues:[...(state().clues||[]),'Santa rescued!']})
  if(result.scoreGame)api('/api/score',{method:'POST',body:JSON.stringify({game:result.scoreGame,score:result.score})}).catch(()=>{})
  if(type==='race'&&(state().questStep||0)===6&&result.win){setState({questStep:7,clues:[...(state().clues||[]),'Tinker says Blitzen saw Jack Frost at the frozen lake.']});toast('Tinker gasps: Blitzen saw Jack Frost near the frozen lake!')}
  if(type==='maze'&&result.win){addCoins(100);toast('Santa is saved! Christmas is back on. +100 coins',5000)}
  else if(result.win)toast(`You won! +${Math.max(0,result.coins||0)} coins`)
  else toast(result.caught?'Jack Frost caught you. Try the maze again!':'Shift complete.')
  queueSave(true)
}

function dialogueNode(id, intro, buttons=[]) {
  const node=document.createElement('div');node.className='dialogue-box'
  const text=document.createElement('div');text.className='dialogue-text';text.textContent=intro
  const input=document.createElement('input');input.placeholder=`Say something to ${npcName(id)}`
  const actions=document.createElement('div');actions.className='dialogue-actions'
  const send=document.createElement('button');send.textContent='Ask'
  send.onclick=async()=>{
    if(!input.value.trim())return
    text.textContent='…'
    try{const r=await api('/api/npc-chat',{method:'POST',body:JSON.stringify({npc:id,message:input.value,state:state()})});text.textContent=r.reply}catch{text.textContent=npcStatic(id)}
    befriend(id);input.value=''
  }
  actions.appendChild(send)
  for(const [label,fn,cls] of buttons){const b=document.createElement('button');b.textContent=label;if(cls)b.className=cls;b.onclick=fn;actions.appendChild(b)}
  node.append(text,input,actions)
  return node
}
function npcStatic(id){return{bernard:'Keep following the clues. Christmas is counting on you.',mrsclaus:'Cookies make every rescue mission warmer.',stablehand:'Blitzen would never abandon Christmas without a reason.',bartender:'I hear plenty in this club, but secrets cost a little courage.',snowball:'Please find Blitzen. He was terrified by the lake.',tinker:'A race settles every argument!',patty:'My mill is as stuck as a candy cane in cocoa.',jackfrost:'You are very persistent for someone standing on thin ice.',santa:'Ho ho ho! Escape this maze quickly!'}[id]||'Lovely weather for Christmas magic.'}
function befriend(id){const friends={...(state().friends||{})};friends[id]=(friends[id]||0)+1;setState({friends});if(id==='snowball'&&friends[id]>=3&&(state().questStep||0)>=7&&!state().canEnterPalace){setState({canEnterPalace:true,invitation:true,questStep:8});toast('Snowball invites you to the Christmas Eve Ball! The palace doors will open for you.',5000)}}
function openNpc(id) {
  const step=state().questStep||0
  let intro=npcStatic(id),buttons=[]
  if(id==='bernard'&&step===0){intro='There you are! Your first job is simple: collect cookies from Mrs. Claus and deliver them to Santa at his launchpad.';buttons.push(['Accept job',()=>{setState({questStep:1});closeModal();toast('Quest started: collect cookies from Mrs. Claus.')},'secondary'])}
  if(id==='snowball'&&step===5&&!state().bellsRung){intro='Snowball cups a mitten to her ear. “The square is too noisy! Ring the three bells in the right order and I will know it is safe to talk.”'}
  else if(id==='snowball'&&step===5){intro='I was looking for Blitzen! He saw Jack Frost doing something suspicious at the frozen lake in Peppermint Woods. Tinker may know more, but Tinker only respects racers.';buttons.push(['Take clue',()=>{setState({questStep:6,clues:[...(state().clues||[]),'Blitzen saw Jack Frost near the frozen lake.']});closeModal()},'secondary'])}
  if(id==='tinker'&&step===6){intro='You want lake gossip? Beat me on the Frost Pass trail first, rookie.';buttons.push(['Race Tinker',()=>launchGame('race'),'blue'])}
  if(id==='jackfrost'&&step>=7){intro='Jack Frost smirks. “Looking for Santa? My palace only opens for invited guests — or someone very sneaky.”'}
  openModal(npcName(id),dialogueNode(id,intro,buttons))
}
function openBakery(){
  const step=state().questStep||0
  const node=document.createElement('div');node.innerHTML='<p>Mrs. Claus dusts flour from her apron as trays of star cookies fill the room with cinnamon warmth.</p>'
  const actions=document.createElement('div');actions.className='dialogue-actions'
  if(step===1){const b=document.createElement('button');b.textContent='Ask for Santa\'s cookies';b.onclick=()=>{setState({questStep:2,hasCookies:true,clues:[...(state().clues||[]),'Cookie tin for Santa']});closeModal();toast('Received a tin of star cookies. Deliver them to Santa\'s Launchpad.')};actions.appendChild(b)}
  const bake=document.createElement('button');bake.className='secondary';bake.textContent='Decorate cookies';bake.onclick=()=>launchGame('cookies');actions.appendChild(bake)
  const talk=document.createElement('button');talk.textContent='Talk';talk.onclick=()=>openNpc('mrsclaus');actions.appendChild(talk)
  node.appendChild(actions);openModal("Mrs. Claus' Bakery",node)
}
function openStable(){
  const node=document.createElement('div');node.innerHTML='<p>The reindeer stamp and snort in their warm stalls. Blitzen\'s stall is empty.</p>'
  const actions=document.createElement('div');actions.className='dialogue-actions'
  const care=document.createElement('button');care.textContent='Care for reindeer';care.onclick=()=>launchGame('care');actions.appendChild(care)
  if((state().reindeerXp||0)>=30){const fly=document.createElement('button');fly.className='blue';fly.textContent='Flying lesson';fly.onclick=()=>launchGame('flight');actions.appendChild(fly)}
  if((state().questStep||0)===3){const clue=document.createElement('button');clue.className='secondary';clue.textContent='Show horseshoe';clue.onclick=()=>{setState({questStep:4,clues:[...(state().clues||[]),'Horseshoe belongs to Blitzen']});closeModal();toast('Stable hand: This shoe belongs to Blitzen! Snowball may know where he went.',5000)};actions.appendChild(clue)}
  node.appendChild(actions);openModal('Reindeer Stables',node)
}
function openGrandstand(){
  const node=document.createElement('div');node.innerHTML='<p>The Velvet Bell glows purple and gold. Elves sip cocoa while a jazzy chiptune band plays by the fire.</p>'
  const actions=document.createElement('div');actions.className='dialogue-actions'
  const work=document.createElement('button');work.textContent='Work cocoa stand';work.onclick=()=>launchGame('cocoa');actions.appendChild(work)
  const cocoa=document.createElement('button');cocoa.className='secondary';cocoa.textContent='Make cocoa · free';cocoa.onclick=()=>{sounds.sfx('bell');toast('You make a marshmallow-cloud cocoa. Cozy +10')};actions.appendChild(cocoa)
  const clue=document.createElement('button');clue.className='blue';clue.textContent='Ask bartender';clue.onclick=()=>openNpc('bartender');actions.appendChild(clue)
  if((state().questStep||0)===4){const abandoned=document.createElement('button');abandoned.textContent='Inspect abandoned cocoa';abandoned.onclick=()=>{setState({questStep:5,clues:[...(state().clues||[]),'Snowball abandoned her cocoa two nights ago']});closeModal();toast('The cocoa was ordered for Snowball — but she never came back for it.',4500)};actions.appendChild(abandoned)}
  node.appendChild(actions);openModal('The Velvet Bell',node)
}
function openPost(){
  const node=document.createElement('div');node.innerHTML='<p>Letters fly through candy-striped pneumatic tubes.</p>'
  const actions=document.createElement('div');actions.className='dialogue-actions'
  const sort=document.createElement('button');sort.textContent='Sort mail for coins';sort.onclick=()=>launchGame('mail');actions.appendChild(sort)
  const send=document.createElement('button');send.className='secondary';send.textContent='Send Christmas card';send.onclick=openMail;actions.appendChild(send)
  node.appendChild(actions);openModal('North Pole Post Office',node)
}
function openFactory(){
  const node=document.createElement('div');node.innerHTML='<p>Tinker shouts cheerful instructions over conveyor bells.</p>'
  const actions=document.createElement('div');actions.className='dialogue-actions'
  const work=document.createElement('button');work.textContent='Assemble toys';work.onclick=()=>launchGame('toys');actions.appendChild(work)
  const talk=document.createElement('button');talk.className='secondary';talk.textContent='Talk to Tinker';talk.onclick=()=>openNpc('tinker');actions.appendChild(talk)
  node.appendChild(actions);openModal('Toy Factory',node)
}
function openMill(){
  const node=document.createElement('div');node.innerHTML='<p>Patty cranks a frozen wheel. “The mill needs candy power! Crush sweets and get it moving again.”</p>'
  const actions=document.createElement('div');actions.className='dialogue-actions'
  const candy=document.createElement('button');candy.textContent='Crush candy';candy.onclick=()=>launchGame('candy');actions.appendChild(candy)
  const talk=document.createElement('button');talk.className='secondary';talk.textContent='Talk to Patty';talk.onclick=()=>openNpc('patty');actions.appendChild(talk)
  if((state().questStep||0)===6){const race=document.createElement('button');race.className='blue';race.textContent='Race Tinker';race.onclick=()=>launchGame('race');actions.appendChild(race)}
  node.appendChild(actions);openModal('Peppermint Old Mill',node)
}
function openPalace(){
  if(!state().canEnterPalace&&(state().questStep||0)<8)return openModal('Ice Palace',Object.assign(document.createElement('div'),{innerHTML:'<p>A frozen guard scans the door. You need either the hidden palace key or an invitation to the Christmas Eve Ball.</p><p class="small">Clue: investigate the frozen lake after defeating Tinker, or befriend Snowball.</p>'}))
  launchGame('maze')
}
function openNeighbor(){
  const others=game.world.cottages.filter(c=>c.username!==game.user.username)
  const node=document.createElement('div');node.innerHTML='<h3>Elf cottages</h3>'
  if(!others.length)node.innerHTML+='<p>No other cottages yet. Invite a friend to move in!</p>'
  for(const cottage of others){
    const card=document.createElement('div');card.className='mail-card';card.innerHTML=`<strong>${escapeHtml(cottage.username)}</strong><br>${escapeHtml(cottage.address)}<br>${(cottage.cottage||[]).length} furniture pieces`
    const mini=document.createElement('div');mini.className='furniture-grid';mini.style.marginTop='6px'
    for(let i=0;i<40;i++){const cell=document.createElement('div');cell.className='furniture-cell';const item=(cottage.cottage||[]).find(p=>p.i===i)?.item;if(item){const cv=document.createElement('canvas');cv.width=30;cv.height=30;drawFurniture(cv.getContext('2d'),item,0,0,30);cell.appendChild(cv)};mini.appendChild(cell)}
    card.appendChild(mini);node.appendChild(card)
  }
  openModal('Village cottages',node)
}

function openStore(){
  const items=[
    ['tree','Potted fir',30],['bed','Candy-striped bed',80],['table','Gingerbread table',35],['fireplace','Tiny fireplace',120],['art','Aurora artwork',60],['rug','Holly rug',25],['mirror','Magic mirror',90],['cocoa','Cocoa set',15]
  ]
  const node=document.createElement('div');node.innerHTML='<p>Buy furniture for your cottage or festive supplies for your elf.</p><div class="tile-grid"></div>'
  const grid=node.querySelector('.tile-grid')
  for(const [id,name,cost] of items){
    const card=document.createElement('div');card.className='shop-item';card.innerHTML=`<strong>${name}</strong><br>${cost} coins<br>`
    const b=document.createElement('button');b.textContent='Buy';b.onclick=()=>{if(coins()<cost)return toast('Not enough coins.');addCoins(-cost);setState({furniture:[...(state().furniture||[]),id]});toast(`${name} added to your furniture bag.`)};card.appendChild(b);grid.appendChild(card)
  }
  for(const [id,name,cost] of [['glasses','Round glasses',20],['bell','Jingle bell',18],['candy','Candy cane',12],['skates','Ice skates',35]]){
    const card=document.createElement('div');card.className='shop-item';card.innerHTML=`<strong>${name}</strong><br>${cost} coins<br>`
    const b=document.createElement('button');b.textContent='Buy & wear';b.onclick=()=>{if(coins()<cost)return toast('Not enough coins.');addCoins(-cost);if(id==='skates')game.elf.shoes='skates';else game.elf.accessory=id;queueSave(true);toast(`Wearing ${name}!`)};card.appendChild(b);grid.appendChild(card)
  }
  openModal('General Store',node)
}
function openCottage(){
  const node=document.createElement('div');node.innerHTML='<p>Your cozy cottage. Choose furniture, then click a floor tile to place it. Click the mirror to change appearance.</p>'
  const inv=document.createElement('div');inv.className='dialogue-actions'
  let selected=null
  const furniture=[...(state().furniture||[]),'mirror']
  for(const item of furniture){const b=document.createElement('button');b.textContent=item;b.className=item==='mirror'?'blue':'secondary';b.onclick=()=>{if(item==='mirror')return openMirror();selected=item;toast(`Selected ${item}`)};inv.appendChild(b)}
  const grid=document.createElement('div');grid.className='furniture-grid'
  let placed=[...(state().cottage||[])]
  function paint(){grid.innerHTML='';for(let i=0;i<40;i++){const c=document.createElement('div');c.className='furniture-cell';const item=placed.find(p=>p.i===i)?.item;if(item){const cv=document.createElement('canvas');cv.width=30;cv.height=30;drawFurniture(cv.getContext('2d'),item,0,0,30);c.appendChild(cv)};c.onclick=()=>{
    if(selected){const without=placed.filter(p=>p.i!==i&&p.item!==selected);without.push({i,item:selected});placed=without;selected=null;setState({cottage:without});paint();return}
    if(item){selected=item;placed=placed.filter(p=>p.i!==i);setState({cottage:placed});toast(`Moving ${item}: click its new tile`);paint()}
  };grid.appendChild(c)}}
  paint();node.append(inv,grid);openModal(`Your cottage · ${game.user.address}`,node)
}
function openMirror(){
  const node=document.createElement('div')
  buildCreator(node,{...game.elf},elf=>{game.elf=elf;game.user.elf=elf;queueSave(true);closeModal();toast('Appearance updated in the magic mirror!')})
  openModal('Magic Mirror',node)
}
function openTree(){
  const node=document.createElement('div')
  const ornaments=game.world.ornaments
  node.innerHTML='<p>The great tree glitters with ornaments designed by visiting elves. Design yours — everyone can see it.</p>'
  const controls=document.createElement('div');controls.className='dialogue-actions'
  const ornament={shape:'ball',color:'gold',pattern:'stripes',message:''}
  for(const shape of ['ball','star','cane']){const b=document.createElement('button');b.textContent=shape;b.onclick=()=>{ornament.shape=shape;paint()};controls.appendChild(b)}
  for(const color of ['red','gold','blue','green','purple','white']){const b=document.createElement('button');b.style.background={red:'#c92f42',gold:'#f7bd3f',blue:'#2878c9',green:'#1f8a5b',purple:'#8b4cc9',white:'#fff6ea'}[color];b.textContent=color;b.onclick=()=>{ornament.color=color;paint()};controls.appendChild(b)}
  const cv=document.createElement('canvas');cv.width=180;cv.height=130
  function paint(){const c=cv.getContext('2d');c.fillStyle='#145f45';c.fillRect(0,0,180,130);drawOrnament(c,60,20,ornament,70)}
  paint()
  const msg=document.createElement('input');msg.placeholder='Short message';msg.maxLength=80;msg.oninput=()=>ornament.message=msg.value
  const hang=document.createElement('button');hang.textContent='Hang ornament';hang.onclick=async()=>{await api('/api/ornament',{method:'POST',body:JSON.stringify(ornament)});await loadWorld();closeModal();toast('Your ornament is shining on the tree!')}
  const gallery=document.createElement('div');gallery.innerHTML=`<h3>Ornaments</h3>${ornaments.map(o=>`<div class="ornament-card"><strong>${escapeHtml(o.by)}</strong>: ${escapeHtml(o.message||o.shape)}</div>`).join('')||'<p>No ornaments yet.</p>'}`
  node.append(controls,cv,msg,hang,gallery)
  if((state().questStep||0)===0){const b=document.createElement('button');b.className='secondary';b.textContent='Meet Bernard';b.onclick=()=>openNpc('bernard');node.prepend(b)}
  if((state().questStep||0)===5&&!state().bellsRung){const b=document.createElement('button');b.className='blue';b.textContent='Ring the 3 bells';b.onclick=openBells;node.prepend(b)}
  openModal('Christmas Square Tree',node)
}
function openBells(){
  const node=document.createElement('div');node.innerHTML='<p>The bells are engraved: “The middle voice calls first, the lowest answers, the highest finishes.” Ring them in that order.</p>'
  const row=document.createElement('div');row.className='dialogue-actions'
  let progress=[]
  const correct=[1,0,2]
  ;[0,1,2].forEach(i=>{
    const b=document.createElement('button');b.textContent=['Low bell','Middle bell','High bell'][i];b.className=i===1?'blue':'secondary'
    b.onclick=()=>{
      sounds.sfx('bell');progress.push(i)
      if(progress[progress.length-1]!==correct[progress.length-1]){progress=[];toast('The bells clang out of tune. Start over.');return}
      if(progress.length===3){setState({bellsRung:true,clues:[...(state().clues||[]),'The three bells summoned Snowball']});addCoins(10);closeModal();toast('The bells ring in harmony. Snowball hurries over! +10 coins',4500)}
    }
    row.appendChild(b)
  })
  node.appendChild(row);openModal('The Three Bells',node)
}
function openMail(){
  const node=document.createElement('div');node.innerHTML='<label>Recipient elf name<input id="mail-to"></label><label>Message<input id="mail-text" maxlength="300"></label>'
  const b=document.createElement('button');b.textContent='Send card';b.onclick=async()=>{try{await api('/api/mail',{method:'POST',body:JSON.stringify({to:node.querySelector('#mail-to').value,text:node.querySelector('#mail-text').value,card:'snowflake'})});toast('Christmas card sent!');closeModal()}catch(e){toast(e.message)}}
  node.appendChild(b);openModal('Send a Christmas card',node)
}
function openMap(canTravel) {
  const node=document.createElement('div');node.innerHTML=`<p>${state().unlockedFlight?'Your reindeer is ready to fly anywhere.':canTravel?'Choose a launchpad destination.':'Open this at a launchpad — or earn reindeer flight to travel instantly.'}</p><div class="map-grid"></div>`
  const grid=node.querySelector('.map-grid')
  for(const key of Object.keys(landNames)){
    const locked=key==='ice'&&!state().canEnterPalace&&(state().questStep||0)<8
    const card=document.createElement('div');card.className=`land-card${locked?' locked':''}`;card.innerHTML=`<h3>${landNames[key]}</h3><p>${{village:'Cottages, shops, cocoa, reindeer, post, toys, and the Christmas tree.',peppermint:'Frozen pond, log cabin, Patty\'s candy mill.',frost:'Build a sleigh and race on icy trails.',ice:'Jack Frost\'s maze and Santa\'s prison.'}[key]}</p>`
    card.onclick=()=>{if(locked)return toast('The Ice Palace is locked.');if(!(state().unlockedFlight||canTravel)&&key!==game.land)return toast('Use a launchpad or unlock reindeer flight.');closeModal();travel(key,470,300,state().unlockedFlight?'reindeer':'launchpad')}
    grid.appendChild(card)
  }
  openModal('North Pole Map',node)
}
$('#map-button').onclick=()=>openMap(false)
$('#bag-button').onclick=()=>{
  const mail=(state().mail||[]).map(m=>`<div class="mail-card"><strong>${escapeHtml(m.from)}</strong>: ${escapeHtml(m.text)}</div>`).join('')||'<p>No mail yet.</p>'
  const node=document.createElement('div');node.innerHTML=`<h3>Clues</h3><p>${(state().clues||[]).join('<br>')||'No clues yet.'}</p><h3>Furniture</h3><p>${(state().furniture||[]).join(', ')||'None yet.'}</p><h3>Mail</h3>${mail}<h3>Reindeer XP</h3><p>${state().reindeerXp||0}/30 ${state().unlockedFlight?'· flight unlocked':''}</p>`
  const scores=document.createElement('button');scores.textContent='View high scores';scores.onclick=openLeaderboards;node.appendChild(scores)
  openModal('Elf bag',node)
}
async function openLeaderboards(){
  const node=document.createElement('div');node.innerHTML='<p>Loading North Pole leaderboards…</p>';openModal('High scores',node)
  const sections=[]
  for(const gameId of ['cocoa','race','flight','mail','toys','candy','quest']){
    try{
      const data=await api(`/api/leaderboard?game=${gameId}`)
      sections.push(`<h3>${gameId}</h3>${(data.scores||[]).map((s,i)=>`${i+1}. ${escapeHtml(s.username)} — ${s.score}`).join('<br>')||'<p>No scores yet.</p>'}`)
    }catch{sections.push(`<h3>${gameId}</h3><p>Unavailable offline.</p>`)}
  }
  node.innerHTML=sections.join('')
}
$('#save-button').onclick=()=>{queueSave(true);toast('Game saved to Netlify server.')}
$('#mute-button').onclick=()=>{$('#mute-button').textContent=sounds.toggle()?'Sound On':'Muted'}

// Quest triggers embedded in locations.
const oldInteract=interact
// Frozen lake key inspection: entering pond at step 7 finds key.
setInterval(()=>{
  if(game.user&&(state().questStep||0)===7&&(state().friends?.snowball||0)>=3&&!state().canEnterPalace){
    setState({canEnterPalace:true,invitation:true,questStep:8,clues:[...(state().clues||[]),'Invitation to the Christmas Eve Ball']})
    toast('Snowball sends you an invitation to the Christmas Eve Ball!',5000)
  }
  if(game.user&&game.land==='peppermint'&&(state().questStep||0)===7&&!state().canEnterPalace){
    const px=game.x+16,py=game.y+24
    if(px>140&&px<350&&py>135&&py<280){setState({canEnterPalace:true,hasKey:true,questStep:8,clues:[...(state().clues||[]),'A cold iron key hidden below the frozen lake']});toast('Something glints beneath the ice — the palace key!',5000)}
  }
  if(game.user&&game.land==='village'&&(state().questStep||0)===2){const nearPad=Math.hypot(game.x-870,game.y-530)<115;if(nearPad&&state().hasCookies){setState({questStep:3,hasCookies:false,hasHorseshoe:true,clues:[...(state().clues||[]),'A mysterious horseshoe']});cutaway()}}
},700)
function cutaway(){
  const node=document.createElement('div');node.innerHTML='<div class="dialogue-text"><strong>Cutaway:</strong> You reach the launchpad, cookie tin in hand — but the sleigh is overturned. Blue frost spirals across the runway. In a flash, Jack Frost drags Santa toward the Ice Palace!<br><br>Only one clue remains: a reindeer horseshoe.</div><p>Take it to the Reindeer Stables.</p>'
  sounds.sfx('error');openModal('Santa has been taken!',node)
}

async function loadWorld(){
  try{
    game.world=await api('/api/world')
    const others=(game.world.cottages||[]).filter(c=>c.username!==game.user?.username).slice(0,2)
    for(const [i,type] of ['cottage2','cottage3'].entries()){
      const obj=lands.village.objects.find(o=>o.type===type)
      if(obj&&others[i])obj.label=`${others[i].username}'s cottage`
    }
  }catch{}
}
buildCreator($('#creator'))
resume()
requestAnimationFrame(gameLoop)
