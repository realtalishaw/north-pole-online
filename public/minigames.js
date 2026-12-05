import { drawReindeer, drawJack, drawSanta, drawElf, drawTile } from './sprites.js'
import { sounds } from './audio.js'

function el(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n }
function makeCanvas(container, h = 430) {
  const canvas = el('canvas', 'mini-canvas')
  canvas.width = 800; canvas.height = h
  container.appendChild(canvas)
  return [canvas, canvas.getContext('2d')]
}
function endButton(container, text, fn) { const b = el('button', '', text); b.type = 'button'; b.onclick = fn; container.appendChild(b); return b }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)) }
function rand(a, b) { return a + Math.random() * (b - a) }

export function startMinigame(type, container, complete, context = {}) {
  container.innerHTML = ''
  const games = { care: careGame, flight: flightGame, cocoa: cocoaGame, mail: mailGame, toys: toyGame, cookies: cookieGame, skating: skateGame, logs: logGame, candy: candyGame, sleigh: sleighGame, race: raceGame, maze: mazeGame }
  return (games[type] || careGame)(container, complete, context)
}

function baseLoop(draw) {
  let live = true, raf
  const frame = (t) => { if (!live) return; draw(t); raf = requestAnimationFrame(frame) }
  raf = requestAnimationFrame(frame)
  return () => { live = false; cancelAnimationFrame(raf) }
}

function careGame(container, complete, context) {
  const wrap = el('div')
  const [canvas, ctx] = makeCanvas(wrap, 310)
  const state = { xp: context.reindeerXp || 0, care: 0, brush: 0, feed: 0, wash: 0, hearts: [] }
  const actions = el('div', 'dialogue-actions')
  const progress = el('div', 'progress', '<span style="width:0%"></span>')
  const info = el('p', 'small', 'Brush, feed, and bathe the reindeer. Each kind of care has a short cooldown. Earn 30 reindeer XP to unlock flying lessons.')
  wrap.prepend(info)
  for (const action of ['brush', 'feed', 'wash']) {
    const b = el('button', action === 'brush' ? 'blue' : 'secondary', `${action} +5 XP`)
    b.onclick = () => {
      if (state[action] > 0) return sounds.sfx('error')
      state[action] = 8
      state.xp += 5; state.care++
      for (let i = 0; i < 8; i++) state.hearts.push({ x: rand(260, 520), y: rand(110, 190), life: 50 })
      sounds.sfx(action === 'wash' ? 'splash' : 'success')
      render()
      if (state.xp >= 30) {
        const fly = el('button', '', 'Start Flying Lesson')
        fly.onclick = () => complete({ xp: state.xp, unlockedFlight: true, startFlight: true, coins: 8 })
        actions.appendChild(fly); fly.focus()
      }
    }
    actions.appendChild(b)
  }
  wrap.appendChild(actions); wrap.appendChild(progress); container.appendChild(wrap)
  function render() {
    progress.firstElementChild.style.width = `${Math.min(100, state.xp / 30 * 100)}%`
  }
  render()
  return baseLoop((t) => {
    ctx.fillStyle = '#9ee7ff'; ctx.fillRect(0, 0, 800, 310)
    for (let x = 0; x < 800; x += 32) for (let y = 170; y < 310; y += 32) drawTile(ctx, 'snow', x, y, 32, t)
    ctx.fillStyle = '#794722'; ctx.fillRect(30, 150, 740, 15); ctx.fillRect(90, 90, 15, 120); ctx.fillRect(690, 90, 15, 120)
    drawReindeer(ctx, 300 + Math.sin(t/500)*10, 110, 5)
    for (const h of state.hearts) { ctx.fillStyle = '#e63e52'; ctx.font = '24px monospace'; ctx.fillText('♥', h.x, h.y - (50-h.life)); h.y -= .25; h.life-- }
    state.hearts = state.hearts.filter(h => h.life > 0)
    for (const a of ['brush','feed','wash']) state[a] = Math.max(0, state[a] - .016)
    ctx.fillStyle = '#251a2f'; ctx.font = '20px Courier New'; ctx.fillText(`Reindeer XP ${state.xp}/30`, 28, 35)
    ctx.fillText(`Care actions ${state.care}`, 28, 60)
  })
}

function flightGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container)
  const st = { y: 200, v: 0, pipes: [], frame: 0, score: 0, over: false }
  const flap = () => { if (!st.over) { st.v = -4.9; sounds.sfx('jump') } }
  canvas.onclick = flap
  const key = (e) => { if (e.code === 'Space') flap() }
  window.addEventListener('keydown', key)
  endButton(container, 'End lesson', () => finish())
  function finish(win = false) {
    window.removeEventListener('keydown', key)
    complete({ score: st.score, coins: Math.max(5, st.score * 3), win, scoreGame: 'flight' })
  }
  return baseLoop((t) => {
    st.frame++
    if (!st.over) {
      st.v += .22; st.y += st.v
      if (st.frame % 90 === 0) st.pipes.push({ x: 820, gap: rand(80, 280), passed: false })
      for (const p of st.pipes) {
        p.x -= 3.4
        if (!p.passed && p.x < 130) { p.passed = true; st.score++; sounds.sfx('coin') }
        if (p.x < 160 && p.x > 80 && (st.y < p.gap - 60 || st.y > p.gap + 60)) st.over = true
      }
      st.pipes = st.pipes.filter(p => p.x > -80)
      if (st.y > 410 || st.y < 0) st.over = true
      if (st.score >= 12) { finish(true); return }
    }
    ctx.fillStyle = '#79c9ff'; ctx.fillRect(0,0,800,430)
    ctx.fillStyle = '#fff'; for (let i=0;i<18;i++) ctx.fillRect((i*97 - st.frame*2)%840, 30+(i*37)%250, 28, 7)
    drawReindeer(ctx, 90, st.y, 3, true)
    for (const p of st.pipes) {
      ctx.fillStyle = '#1f8a5b'; ctx.fillRect(p.x, 0, 52, p.gap - 60); ctx.fillRect(p.x, p.gap + 60, 52, 430)
      ctx.fillStyle = '#c92f42'; ctx.fillRect(p.x - 3, p.gap - 68, 58, 12); ctx.fillRect(p.x - 3, p.gap + 56, 58, 12)
    }
    ctx.fillStyle = '#251a2f'; ctx.font = '26px Courier New'; ctx.fillText(`Flying lesson: ${st.score}/12 gates`, 20, 35)
    if (st.over) { ctx.fillStyle = '#c92f42'; ctx.fillText('Crash! End the lesson to collect your practice coins.', 100, 220) }
  })
}

function cocoaGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container)
  const st = { customers: [], spawn: 0, stars: 5, served: 0, coins: 0, selected: null, carrying: null, time: 90, last: performance.now(), over: false }
  const tables = [{x:180,y:180},{x:400,y:180},{x:620,y:180},{x:290,y:310},{x:510,y:310}]
  const machine = {x:40,y:180}
  function click(e) {
    if (st.over) return
    const r = canvas.getBoundingClientRect(), x = (e.clientX-r.left)*800/r.width, y = (e.clientY-r.top)*430/r.height
    if (Math.hypot(x-machine.x,y-machine.y) < 55) { st.carrying = 'cocoa'; sounds.sfx('bell'); return }
    const c = st.customers.find(c => Math.hypot(x-c.x,y-c.y) < 42)
    if (!c) return
    if (c.stage === 'waiting') { c.stage = 'seated'; c.table = tables.find(t => !st.customers.some(o => o.table === t && o !== c)); if (c.table) { c.x = c.table.x; c.y = c.table.y } sounds.sfx('door') }
    else if (c.stage === 'seated') { c.stage = 'ordered'; c.order = Math.random() < .5 ? 'cocoa' : 'mint cocoa'; sounds.sfx('step') }
    else if (c.stage === 'ordered' && st.carrying) {
      if ((c.order === 'mint cocoa') === (st.carrying === 'mint cocoa') || c.order === 'cocoa') {
        c.stage = 'done'; st.served++; st.coins += c.patience > 25 ? 8 : 5; st.carrying = null; sounds.sfx('coin')
      } else { c.stage = 'leaves'; st.stars--; st.carrying = null; sounds.sfx('error') }
    }
    else if (c.stage === 'done') { c.stage = 'cleared'; st.coins += 2; sounds.sfx('success') }
  }
  canvas.onclick = click
  endButton(container, 'Close shift', () => finish())
  function finish() { if (!st.over) { st.over = true; complete({ score: st.coins, coins: st.coins, stars: st.stars, win: st.stars > 0, scoreGame: 'cocoa' }) } }
  return baseLoop(() => {
    const now = performance.now(), dt = Math.min(.05,(now-st.last)/1000); st.last = now
    if (!st.over) {
      st.time -= dt; st.spawn -= dt
      if (st.spawn <= 0 && st.customers.filter(c=>!['cleared','leaves'].includes(c.stage)).length < 6) {
        st.customers.push({x:760,y:95,stage:'waiting',patience:36,elf:{skin:Math.floor(rand(0,4)),hairColor:Math.floor(rand(0,5)),outfitColor:Math.floor(rand(0,6)),clothing:Math.random()<.5?'dress':'separates'}}); st.spawn = rand(4,8)
      }
      for (const c of st.customers) {
        if (!['cleared','leaves','done'].includes(c.stage)) c.patience -= dt
        if (c.patience <= 0 && c.stage !== 'leaves') { c.stage = 'leaves'; st.stars--; sounds.sfx('error') }
      }
      st.customers = st.customers.filter(c => c.stage !== 'cleared' && !(c.stage === 'leaves' && (c.y -= 30*dt) < 40))
      if (st.stars <= 0 || st.time <= 0) finish()
    }
    ctx.fillStyle = '#6d3977'; ctx.fillRect(0,0,800,430)
    ctx.fillStyle = '#8e4f99'; for (let y=0;y<430;y+=32) for(let x=0;x<800;x+=32) if((x+y)%64===0) ctx.fillRect(x,y,32,32)
    ctx.fillStyle = '#f7bd3f'; ctx.fillRect(15,145,85,100); ctx.fillStyle='#fff'; ctx.fillRect(35,165,45,35); ctx.fillStyle='#8a5530'; ctx.fillRect(40,172,35,10)
    ctx.fillStyle='#fff6d7'; ctx.font='16px Courier New'; ctx.fillText('COCOA',25,135)
    for (const t of tables) { ctx.fillStyle='#8a5530'; ctx.fillRect(t.x-32,t.y-18,64,36); ctx.fillStyle='#fff6ea'; ctx.fillRect(t.x-25,t.y-12,50,24) }
    for (const c of st.customers) {
      drawElf(ctx,c.x-16,c.y-32,c.elf,Math.floor(performance.now()/180)%3,2)
      ctx.fillStyle = c.patience > 18 ? '#1f8a5b' : c.patience > 8 ? '#f08a2d' : '#c92f42'; ctx.fillRect(c.x-20,c.y-43,40*c.patience/36,5)
      ctx.fillStyle='#fff'; ctx.font='12px Courier New'; ctx.fillText(c.stage === 'ordered' ? c.order : c.stage, c.x-26, c.y+23)
    }
    ctx.fillStyle='#fff6d7'; ctx.font='22px Courier New'; ctx.fillText(`Stars ${'★'.repeat(st.stars)}  Coins ${st.coins}  Time ${Math.ceil(st.time)}  Carrying ${st.carrying||'nothing'}`, 20, 28)
    ctx.font='15px Courier New'; ctx.fillText('Click customer: seat, take order, serve cocoa, clean table. Mint drinkers accept cocoa when hurried!', 20, 410)
  })
}

function mailGame(container, complete) {
  const wrap = el('div')
  const card = el('div', 'panel')
  const bins = el('div', 'dialogue-actions')
  const names = ['Candy Cane Lane','Gingerbread Way','Tinsel Terrace','Snowdrop Street']
  const colors = ['#c92f42','#f08a2d','#8b4cc9','#2878c9']
  let round = 0, score = 0, current = null
  function next() {
    if (round >= 10) return complete({ score, coins: score*2, win: score >= 7, scoreGame: 'mail' })
    const i = Math.floor(rand(0,4)); current = { street: names[i], color: colors[i], urgent: Math.random()<.25 }
    card.innerHTML = `<h3>Letter ${round+1}/10</h3><div style="height:70px;border:4px solid #251a2f;background:${current.color};display:grid;place-items:center;color:white">${current.street}<br>${current.urgent?'URGENT':''}</div>`
  }
  names.forEach((n,i)=>{ const b=el('button','',n); b.style.background=colors[i]; b.onclick=()=>{ if(n===current.street){score++;sounds.sfx('coin')}else sounds.sfx('error'); round++; next() }; bins.appendChild(b) })
  wrap.append(card,bins); container.appendChild(wrap); next()
  return () => {}
}

function toyGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container)
  const parts = ['wheel','star','doll','bell']
  const st = { x: 780, need: parts[0], score: 0, round: 0, speed: 3.2, message: 'Click the part needed for the toy as it reaches the assembly zone.' }
  const buttons = el('div','dialogue-actions')
  for (const p of parts) {
    const b = el('button','secondary',p)
    b.onclick = () => {
      if (st.x > 280 && st.x < 430 && p === st.need) { st.score++; st.round++; st.x=780; st.need=parts[Math.floor(rand(0,4))]; st.speed+=.25; sounds.sfx('success') }
      else { sounds.sfx('error'); st.message='Wrong part or bad timing!' }
    }
    buttons.appendChild(b)
  }
  container.appendChild(buttons)
  endButton(container,'Clock out',()=>complete({score:st.score,coins:st.score*3,win:st.score>=8,scoreGame:'toys'}))
  return baseLoop(()=>{
    st.x -= st.speed
    if (st.x < 60) { st.x = 780; st.need=parts[Math.floor(rand(0,4))]; st.round++ }
    ctx.fillStyle='#2f3548'; ctx.fillRect(0,0,800,430)
    ctx.fillStyle='#6d7387'; ctx.fillRect(0,190,800,70)
    ctx.fillStyle='#f7bd3f'; ctx.fillRect(285,175,145,100)
    ctx.fillStyle='#fff6d7'; ctx.font='24px Courier New'; ctx.fillText(`Need: ${st.need}   assembled: ${st.score}`,25,40)
    ctx.fillStyle='#c92f42'; ctx.fillRect(st.x,205,55,35); ctx.fillStyle='#f7bd3f'; ctx.fillRect(st.x+8,196,39,14)
    ctx.fillStyle='#fff'; ctx.font='16px Courier New'; ctx.fillText(st.message,25,405)
  })
}

function cookieGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container, 430)
  let color = '#c92f42', count = 0
  const palette = el('div','dialogue-actions')
  for (const c of ['#c92f42','#f7bd3f','#1f8a5b','#2878c9','#fff6ea','#8b4cc9']) { const b=el('button','', ''); b.style.background=c; b.style.width='36px'; b.onclick=()=>{color=c}; palette.appendChild(b) }
  container.prepend(palette)
  canvas.onclick = e => {
    const r=canvas.getBoundingClientRect(), x=(e.clientX-r.left)*800/r.width, y=(e.clientY-r.top)*430/r.height
    ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,5+Math.random()*8,0,Math.PI*2); ctx.fill(); count++; sounds.sfx('match')
  }
  ctx.fillStyle='#f2c47d'; ctx.fillRect(0,0,800,430)
  ctx.fillStyle='#c98242'; ctx.beginPath(); ctx.arc(400,215,145,0,Math.PI*2); ctx.fill()
  ctx.fillStyle='#e0a15b'; ctx.beginPath(); ctx.arc(400,215,125,0,Math.PI*2); ctx.fill()
  ctx.fillStyle='#251a2f'; ctx.font='20px Courier New'; ctx.fillText('Click the cookie to pipe icing and sprinkles.',20,30)
  endButton(container,'Finish cookie',()=>complete({score:count,coins:0,win:true,cookie:true}))
  return () => {}
}

function skateGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container)
  const keys = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
  let seq=[], idx=0, score=0, round=0, timer=3
  function newSeq(){ seq=Array.from({length:4+Math.min(4,round)},()=>keys[Math.floor(rand(0,4))]); idx=0; timer=4 }
  newSeq()
  const key=e=>{ if(!keys.includes(e.key))return; if(e.key===seq[idx]){idx++;score+=10;sounds.sfx('match'); if(idx>=seq.length){round++;newSeq()}} else {score=Math.max(0,score-5);sounds.sfx('error')} }
  window.addEventListener('keydown',key)
  endButton(container,'Leave pond',()=>{window.removeEventListener('keydown',key);complete({score,coins:0,win:true})})
  return baseLoop(()=>{
    timer-=.016; if(timer<=0){round++;newSeq()}
    ctx.fillStyle='#9ee7ff';ctx.fillRect(0,0,800,430)
    for(let x=0;x<800;x+=32)for(let y=0;y<430;y+=32)drawTile(ctx,'ice',x,y,32,performance.now())
    ctx.fillStyle='#251a2f';ctx.font='24px Courier New';ctx.fillText(`Ice skating score ${score}`,25,35)
    ctx.font='42px Courier New'; seq.forEach((k,i)=>{ctx.fillStyle=i<idx?'#1f8a5b':'#251a2f';ctx.fillText(k.replace('Arrow',''),180+i*105,230)})
    ctx.fillStyle='#c92f42';ctx.fillRect(180,260,440*timer/4,12)
  })
}

function logGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container)
  let pos=0,dir=1,hits=0,misses=0
  canvas.onclick=()=>{ if(pos>.42&&pos<.58){hits++;sounds.sfx('chop')}else{misses++;sounds.sfx('error')} if(hits>=10)complete({score:hits*10-misses*3,coins:18+hits,win:true,scoreGame:'logs'}) }
  endButton(container,'Stop chopping',()=>complete({score:hits*10-misses*3,coins:hits,win:hits>4,scoreGame:'logs'}))
  return baseLoop(()=>{
    pos+=dir*.012; if(pos>1||pos<0)dir*=-1
    ctx.fillStyle='#145f45';ctx.fillRect(0,0,800,430)
    ctx.fillStyle='#794722';ctx.fillRect(330,135,145,135);ctx.fillStyle='#e1b56a';ctx.beginPath();ctx.arc(402,190,60,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#251a2f';ctx.fillRect(180,335,440,25);ctx.fillStyle='#f7bd3f';ctx.fillRect(180+440*.42,335,440*.16,25)
    ctx.fillStyle='#c92f42';ctx.fillRect(180+440*pos-5,327,10,42)
    ctx.fillStyle='#fff6d7';ctx.font='24px Courier New';ctx.fillText(`Hits ${hits}/10 Misses ${misses}`,30,38)
    ctx.font='16px Courier New';ctx.fillText('Click when the red axe marker is inside the gold sweet spot.',90,405)
  })
}

function candyGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container, 480)
  const colors=['#c92f42','#f7bd3f','#1f8a5b','#2878c9','#8b4cc9']
  const grid=Array.from({length:6},()=>Array.from({length:6},()=>Math.floor(rand(0,5))))
  let selected=null,score=0,moves=20
  function matches(){
    const found=new Set()
    for(let y=0;y<6;y++)for(let x=0;x<4;x++)if(grid[y][x]===grid[y][x+1]&&grid[y][x]===grid[y][x+2])for(let i=0;i<3;i++)found.add(`${x+i},${y}`)
    for(let x=0;x<6;x++)for(let y=0;y<4;y++)if(grid[y][x]===grid[y+1][x]&&grid[y][x]===grid[y+2][x])for(let i=0;i<3;i++)found.add(`${x},${y+i}`)
    return [...found].map(s=>s.split(',').map(Number))
  }
  function collapse(){
    const m=matches(); if(!m.length)return false
    for(const [x,y] of m)grid[y][x]=null
    score+=m.length*10
    for(let x=0;x<6;x++){const col=grid.map(r=>r[x]).filter(v=>v!=null);while(col.length<6)col.unshift(Math.floor(rand(0,5)));for(let y=0;y<6;y++)grid[y][x]=col[y]}
    sounds.sfx('match');return true
  }
  canvas.onclick=e=>{
    if(moves<=0)return
    const r=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*800/r.width/100),y=Math.floor((e.clientY-r.top)*480/r.height/80)
    if(x<0||x>5||y<0||y>5)return
    if(!selected)selected=[x,y]
    else{
      const [sx,sy]=selected
      if(Math.abs(sx-x)+Math.abs(sy-y)===1){[grid[sy][sx],grid[y][x]]=[grid[y][x],grid[sy][sx]];moves--;let chain=0;while(collapse()&&chain++<5){}}
      selected=null
    }
    if(moves<=0)complete({score,coins:Math.floor(score/20),win:score>=500,scoreGame:'candy'})
  }
  endButton(container,'Leave mill',()=>complete({score,coins:Math.floor(score/20),win:score>=500,scoreGame:'candy'}))
  return baseLoop(()=>{
    ctx.fillStyle='#fff1c7';ctx.fillRect(0,0,800,480)
    for(let y=0;y<6;y++)for(let x=0;x<6;x++){
      ctx.fillStyle='#e4c48f';ctx.fillRect(x*100+60,y*80+10,94,74)
      ctx.fillStyle=colors[grid[y][x]];ctx.beginPath();ctx.arc(x*100+107,y*80+47,25,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='rgba(255,255,255,.45)';ctx.fillRect(x*100+94,y*80+28,8,24)
      if(selected&&selected[0]===x&&selected[1]===y){ctx.strokeStyle='#251a2f';ctx.lineWidth=5;ctx.strokeRect(x*100+60,y*80+10,94,74)}
    }
    ctx.fillStyle='#251a2f';ctx.font='24px Courier New';ctx.fillText(`Candy power ${score}  Moves ${moves}`,20,35)
    ctx.font='16px Courier New';ctx.fillText('Swap adjacent candies to match 3+. Patty uses crushed candy to restart the mill.',100,465)
  })
}

function sleighGame(container, complete, context) {
  const wrap=el('div')
  const state={color:context.sleigh?.color||'red',trim:context.sleigh?.trim||'gold',powerups:[...(context.sleigh?.powerups||[])]}
  const colors=['red','green','blue','purple','white']; const colorHex={red:'#c92f42',green:'#1f8a5b',blue:'#2878c9',purple:'#8b4cc9',white:'#fff6ea'}
  const trims=['gold','silver','peppermint']; const trimHex={gold:'#f7bd3f',silver:'#d7e0ea',peppermint:'#e63e52'}
  wrap.innerHTML='<p>Decorate your sleigh and buy race powerups. Powerups cost 25 coins each and persist in your save.</p>'
  const [canvas,ctx]=makeCanvas(wrap,260)
  function paint(){
    ctx.fillStyle='#9ee7ff';ctx.fillRect(0,0,800,260)
    ctx.fillStyle=colorHex[state.color];ctx.fillRect(220,105,290,65);ctx.fillRect(265,65,145,55)
    ctx.fillStyle=trimHex[state.trim];ctx.fillRect(205,166,350,15);ctx.fillRect(230,96,230,10)
    ctx.fillStyle='#251a2f';ctx.fillRect(230,190,120,8);ctx.fillRect(410,190,120,8)
    ctx.fillStyle='#fff6d7';ctx.font='20px Courier New';ctx.fillText(`Powerups: ${state.powerups.join(', ')||'none'}`,190,45)
  }
  for(const [label,arr,values] of [['Color','color',colors],['Trim','trim',trims]]){
    const row=el('div','dialogue-actions',`<strong>${label}</strong>`)
    for(const v of values){const b=el('button','',v);b.style.background=(arr==='color'?colorHex:trimHex)[v];b.onclick=()=>{state[arr]=v;paint()};row.appendChild(b)}
    wrap.appendChild(row)
  }
  const powers=el('div','dialogue-actions')
  for(const p of ['rocket','skates','bell-shield']){const b=el('button','blue',`${p} · 25c`);b.onclick=()=>{if(state.powerups.includes(p))return;const existing=context.sleigh?.powerups||[];const cost=(state.powerups.filter(x=>!existing.includes(x)).length+1)*25;if(cost>(context.coins||0))return sounds.sfx('error');state.powerups.push(p);sounds.sfx('coin');paint()};powers.appendChild(b)}
  wrap.appendChild(powers)
  endButton(wrap,'Save sleigh',()=>complete({coins:-25*state.powerups.filter(p=>!(context.sleigh?.powerups||[]).includes(p)).length,sleigh:state,win:true}))
  container.appendChild(wrap);paint();return()=>{}
}

function raceGame(container, complete, context) {
  const [canvas, ctx] = makeCanvas(container)
  const st={lane:1,x:80,progress:0,npc:0,obstacles:[],finished:false,frame:0,powerups:context.sleigh?.powerups||[]}
  const key=e=>{if(e.key==='ArrowUp')st.lane=Math.max(0,st.lane-1);if(e.key==='ArrowDown')st.lane=Math.min(2,st.lane+1)}
  window.addEventListener('keydown',key)
  function finish(win){if(st.finished)return;st.finished=true;window.removeEventListener('keydown',key);context.reportRace?.(st.progress,true);complete({score:Math.floor(st.progress),coins:win?45:10,win,scoreGame:'race'})}
  endButton(container,'End race',()=>finish(false))
  return baseLoop(()=>{
    st.frame++
    if(!st.finished){
      const boost=st.powerups.includes('rocket')?1.25:1
      st.progress+=(2.5+st.lane*.15)*boost; st.npc+=2.3
      if(st.frame%20===0)context.reportRace?.(st.progress,false)
      if(st.frame%70===0)st.obstacles.push({x:850,lane:Math.floor(rand(0,3))})
      for(const o of st.obstacles){o.x-=6;if(Math.abs(o.x-120)<25&&o.lane===st.lane){st.progress-=st.powerups.includes('bell-shield')?3:14;sounds.sfx('error')}}
      st.obstacles=st.obstacles.filter(o=>o.x>-30)
      if(st.progress>=1000)finish(st.progress>=st.npc)
    }
    ctx.fillStyle='#c5f5ff';ctx.fillRect(0,0,800,430)
    for(let l=0;l<3;l++){ctx.fillStyle=l%2?'#e9fdff':'#aeeaff';ctx.fillRect(0,110+l*95,800,85);ctx.fillStyle='#2878c9';for(let x=0;x<800;x+=90)ctx.fillRect(x-(st.frame*4%90),150+l*95,45,5)}
    for(const o of st.obstacles){ctx.fillStyle='#53607c';ctx.fillRect(o.x,130+o.lane*95,32,42);ctx.fillStyle='#fff';ctx.fillRect(o.x+5,124+o.lane*95,22,8)}
    drawSleigh(ctx,100,118+st.lane*95,context.sleigh)
    drawSleigh(ctx,100+st.npc-st.progress,20,'npc')
    const racers=Object.entries(context.racers?.()||{}).filter(([,r])=>Date.now()-r.at<8000)
    racers.forEach(([name,r],i)=>{
      const lane=i%3, x=100+((r.progress-st.progress)*.55)
      drawSleigh(ctx,x,118+lane*95,{color:'blue'})
      ctx.fillStyle='#251a2f';ctx.font='12px Courier New';ctx.fillText(name,x,112+lane*95)
    })
    ctx.fillStyle='#251a2f';ctx.font='22px Courier New';ctx.fillText(`You ${Math.floor(st.progress)}/1000 · Rival ${Math.floor(st.npc)}/1000${racers.length?` · ${racers.length} online racer${racers.length>1?'s':''}`:''}`,20,35)
    ctx.font='16px Courier New';ctx.fillText('Arrow Up/Down changes lanes. Avoid ice rocks.',20,410)
  })
}
function drawSleigh(ctx,x,y,sleigh){
  const colors={red:'#c92f42',green:'#1f8a5b',blue:'#2878c9',purple:'#8b4cc9',white:'#fff6ea',npc:'#6d7387'}
  ctx.fillStyle=colors[typeof sleigh==='string'?sleigh:sleigh?.color]||colors.red;ctx.fillRect(x,y+22,72,25);ctx.fillRect(x+16,y,38,28)
  ctx.fillStyle='#f7bd3f';ctx.fillRect(x-5,y+45,90,6);ctx.fillRect(x+8,y+17,55,4)
}

function mazeGame(container, complete) {
  const [canvas, ctx] = makeCanvas(container, 520)
  const w=19,h=13,t=38,grid=[]
  for(let y=0;y<h;y++){grid[y]=[];for(let x=0;x<w;x++)grid[y][x]=(x===0||y===0||x===w-1||y===h-1||(x%2===0&&y%2===0))?1:0}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(grid[y][x]===0&&Math.random()<.22)grid[y][x]=1
  grid[1][1]=0;grid[h-2][w-2]=0
  for(let x=1;x<w-1;x++)grid[1][x]=0
  for(let y=1;y<h-1;y++)grid[y][w-2]=0
  grid[3][w-4]=0
  const st={x:1,y:1,jx:w-4,jy:3,timer:100,move:0,win:false,lose:false,traps:new Set(['5,3','9,7','13,5','7,9'])}
  const key=e=>{
    const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!d||st.win||st.lose)return
    const nx=st.x+d[0],ny=st.y+d[1]
    if(grid[ny]?.[nx]===0){st.x=nx;st.y=ny;sounds.sfx('step')}
    if(st.traps.has(`${st.x},${st.y}`)){st.timer-=15;st.traps.delete(`${st.x},${st.y}`);sounds.sfx('error')}
    if(st.x===w-2&&st.y===h-2){st.win=true;setTimeout(()=>complete({score:Math.ceil(st.timer)*10,coins:100,win:true,santaSaved:true,scoreGame:'quest'}),500)}
  }
  window.addEventListener('keydown',key)
  endButton(container,'Retreat from palace',()=>{window.removeEventListener('keydown',key);complete({score:0,coins:0,win:false})})
  return baseLoop(()=>{
    if(!st.win&&!st.lose){
      st.timer-=.016
      st.move-=.016
      if(st.move<=0){
        st.move=.45
        const dx=Math.sign(st.x-st.jx),dy=Math.sign(st.y-st.jy)
        const options=[[dx,0],[0,dy],[dx,dy]].filter(([x,y])=>(x||y)&&grid[st.jy+y]?.[st.jx+x]===0)
        if(options.length){const [x,y]=options[0];st.jx+=x;st.jy+=y}
      }
      if(st.timer<=0||Math.abs(st.x-st.jx)+Math.abs(st.y-st.jy)===0){st.lose=true;setTimeout(()=>{window.removeEventListener('keydown',key);complete({score:0,coins:0,win:false,caught:true})},500)}
    }
    ctx.fillStyle='#16213e';ctx.fillRect(0,0,800,520)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const px=40+x*t,py=15+y*t
      if(grid[y][x]){ctx.fillStyle='#9ee7ff';ctx.fillRect(px,py,t,t);ctx.fillStyle='#e9fdff';ctx.fillRect(px+4,py+4,t-8,t-8)}
      else{ctx.fillStyle='#25509b';ctx.fillRect(px,py,t,t)}
      if(st.traps.has(`${x},${y}`)){ctx.fillStyle='#111827';ctx.beginPath();ctx.arc(px+t/2,py+t/2,8,0,Math.PI*2);ctx.fill()}
    }
    drawElf(ctx,40+st.x*t+4,15+st.y*t+2,{skin:0,hairColor:1,outfitColor:1,hat:'santa'},0,1.5)
    drawJack(ctx,40+st.jx*t+4,15+st.jy*t+2,1.7)
    drawSanta(ctx,40+(w-2)*t+4,15+(h-2)*t+2,1.7)
    ctx.fillStyle='#fff6d7';ctx.font='22px Courier New';ctx.fillText(`Find Santa before time runs out: ${Math.ceil(st.timer)}`,28,505)
    if(st.lose){ctx.fillStyle='#c92f42';ctx.font='32px Courier New';ctx.fillText('Jack Frost caught you!',210,270)}
  })
}
