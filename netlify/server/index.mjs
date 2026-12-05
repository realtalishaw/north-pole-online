import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { WebSocketServer } from 'ws'
import { getStore } from '@netlify/blobs'

const serverDir = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(serverDir, '../..')
const publicDir = path.join(root, 'public')
const localDataDir = path.join(root, '.data')
const port = Number(process.env.PORT) || 8888

class LocalStore {
  constructor(name) {
    this.file = path.join(localDataDir, `${name}.json`)
    this.memory = null
    this.writeQueue = Promise.resolve()
  }
  async load() {
    if (this.memory) return this.memory
    if (!existsSync(this.file)) this.memory = {}
    else this.memory = JSON.parse(await readFile(this.file, 'utf8'))
    return this.memory
  }
  async persist() {
    const write = async () => {
      await mkdir(localDataDir, { recursive: true })
      const temp = `${this.file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(temp, JSON.stringify(this.memory, null, 2))
      await rename(temp, this.file)
    }
    this.writeQueue = this.writeQueue.then(write, write)
    await this.writeQueue
  }
  async get(key, options = {}) {
    const data = await this.load()
    const value = data[key]
    if (value == null) return null
    return options.type === 'json' ? value : JSON.stringify(value)
  }
  async setJSON(key, value, options = {}) {
    await this.load()
    const etag = this.memory[key] === undefined ? null : crypto.createHash('sha1').update(JSON.stringify(this.memory[key])).digest('hex')
    if (options.onlyIfNew && this.memory[key] !== undefined) return { modified: false }
    if (options.onlyIfMatch && this.memory[key] !== undefined && etag !== options.onlyIfMatch) return { modified: false }
    if (options.onlyIfMatch && this.memory[key] === undefined) return { modified: false }
    this.memory[key] = value
    const nextEtag = crypto.createHash('sha1').update(JSON.stringify(value)).digest('hex')
    await this.persist()
    return { modified: true, etag: nextEtag }
  }
  async getWithMetadata(key, options = {}) {
    const data = await this.get(key, options)
    if (data == null) return null
    return { data, etag: crypto.createHash('sha1').update(JSON.stringify(data)).digest('hex'), metadata: {} }
  }
  async list() {
    const data = await this.load()
    return { blobs: Object.keys(data).map((key) => ({ key })) }
  }
}

let blobs
function store() {
  if (blobs) return blobs
  try {
    blobs = getStore('north-pole-online')
  } catch {
    blobs = new LocalStore('north-pole-online')
  }
  return blobs
}

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }
})
const bad = (message, status = 400) => json({ error: message }, status)
const randomId = () => crypto.randomBytes(18).toString('hex')
const normalizeName = (name) => String(name || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24)
const choice = (value, allowed, fallback) => allowed.includes(value) ? value : fallback
const integerChoice = (value, max, fallback = 0) => Number.isInteger(value) && value >= 0 && value <= max ? value : fallback
const sanitizeElf = (elf = {}) => ({
  skin: integerChoice(elf.skin, 3),
  hairColor: integerChoice(elf.hairColor, 4, 1),
  eyeColor: integerChoice(elf.eyeColor, 3),
  clothing: choice(elf.clothing, ['separates', 'dress'], 'separates'),
  outfitColor: integerChoice(elf.outfitColor, 5, 1),
  bottom: choice(elf.bottom, ['plain', 'striped', 'buttons'], 'plain'),
  shoes: choice(elf.shoes, ['boots', 'curl-toes', 'skates'], 'boots'),
  hat: choice(elf.hat, ['none', 'santa', 'earmuffs', 'beanie', 'crown'], 'santa'),
  accessory: choice(elf.accessory, ['none', 'scarf', 'glasses', 'bell', 'candy'], 'scarf')
})
const npcState = (state = {}) => ({
  questStep: integerChoice(state.questStep, 20),
  clues: Array.isArray(state.clues) ? state.clues.slice(-12).map((c) => String(c).slice(0, 160)) : [],
  inventory: Array.isArray(state.inventory) ? state.inventory.slice(-20).map((c) => String(c).slice(0, 60)) : [],
  reindeerXp: Math.max(0, Math.floor(Number(state.reindeerXp) || 0)),
  unlockedFlight: !!state.unlockedFlight,
  hasHorseshoe: !!state.hasHorseshoe,
  canEnterPalace: !!state.canEnterPalace
})
const rateBuckets = new Map()
function rateLimited(key, limit = 5, windowMs = 60000, record = true) {
  const now = Date.now()
  const hits = (rateBuckets.get(key) || []).filter((at) => now - at < windowMs)
  if (hits.length >= limit) { rateBuckets.set(key, hits); return true }
  if (record) hits.push(now)
  rateBuckets.set(key, hits)
  if (rateBuckets.size > 2000) rateBuckets.delete(rateBuckets.keys().next().value)
  return false
}
const clientIp = (req) => String(req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim()
const hashPassword = (password, salt) => crypto.pbkdf2Sync(String(password), salt, 12000, 32, 'sha256').toString('hex')
const safeUser = (user) => ({
  username: user.username,
  elf: user.elf,
  address: user.address,
  coins: user.coins || 0,
  xp: user.xp || 0,
  state: user.state || {},
  createdAt: user.createdAt
})


async function getJson(key) {
  const value = await store().get(key, { type: 'json', consistency: 'strong' })
  if (value && typeof value === 'object' && 'data' in value && 'metadata' in value) return value.data
  if (value && typeof value === 'object' && 'data' in value && Object.keys(value).every((k) => ['data','etag','metadata'].includes(k))) return value.data
  return value
}

async function updateJson(key, fallback, updater) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const entry = store().getWithMetadata
      ? await store().getWithMetadata(key, { type: 'json', consistency: 'strong' })
      : { data: await getJson(key) }
    const current = entry?.data ?? fallback
    const next = await updater(current)
    const options = entry?.etag ? { onlyIfMatch: entry.etag } : entry ? {} : { onlyIfNew: true }
    const result = await store().setJSON(key, next, options)
    if (result?.modified !== false) return next
  }
  throw new Error(`Could not update ${key} safely`)
}

async function readJson(req) {
  try { return await req.json() } catch { return {} }
}
async function getUser(username) {
  const key = `user:${normalizeName(username)}`
  return await getJson(key)
}
async function saveUser(user) {
  await store().setJSON(`user:${normalizeName(user.username)}`, user)
}
async function userFromToken(reqOrToken) {
  const token = typeof reqOrToken === 'string' ? reqOrToken : new URL(reqOrToken.url).searchParams.get('token') || reqOrToken.headers.get('x-session-token')
  if (!token) return null
  const session = await getJson(`session:${token}`)
  if (!session) return null
  const user = await getUser(session.username)
  return user ? { user, token } : null
}
function cottageAddress(username) {
  const n = 100 + (crypto.createHash('sha1').update(username).digest()[0] % 850)
  const streets = ['Candy Cane Lane', 'Gingerbread Way', 'Tinsel Terrace', 'Snowdrop Street', 'Holly Hollow']
  const s = streets[crypto.createHash('sha1').update(username).digest()[1] % streets.length]
  return `${n} ${s}`
}

const npcLore = {
  bernard: 'Bernard is the kind but worried head elf. He organizes elf jobs, knows Santa has vanished, and guides the quest to save Christmas.',
  mrsclaus: 'Mrs. Claus is warm, practical, and protective. She bakes cookies for Santa and notices small details others miss.',
  stablehand: 'The stable hand cares for the reindeer and knows Blitzen has been missing for days. They recognize Blitzen\'s horseshoe.',
  bartender: 'The Velvet Bell bartender hears everything in Christmas Square. Snowball left cocoa untouched two nights ago.',
  snowball: 'Snowball is Blitzen\'s caretaker, shy but loyal, and knows Blitzen saw Jack Frost near the frozen lake.',
  tinker: 'Tinker runs the Toy Factory and loves competitions. Tinker races in Peppermint Woods and gossiping after losing.',
  patty: 'Patty runs the Old Mill in Peppermint Woods and needs crushed candy to power the mill.',
  jackfrost: 'Jack Frost is vain, slippery, and tricksy. He kidnapped Santa and locked him in the Ice Palace, but never directly confesses unless confronted with proof.',
  santa: 'Santa is imprisoned in the Ice Palace maze until the player rescues him.'
}

async function npcReply(npc, message, playerState = {}) {
  const fallback = npcFallback(npc, message, playerState)
  const key = process.env.OPENAI_API_KEY
  if (!key) return fallback
  try {
    const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')
    const prompt = [
      { role: 'system', content: `You are ${npc}, an NPC in a cozy retro Christmas elf game. Stay fully in character, be concise (1-3 sentences), playful, helpful, and use this lore: ${npcLore[npc] || 'A friendly North Pole resident.'} Player quest state: ${JSON.stringify(playerState)}. You may reveal clues only when appropriate to the quest state; never mention being an AI model.` },
      { role: 'user', content: String(message || '').slice(0, 1000) }
    ]
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.NPC_MODEL || 'gpt-4o-mini', messages: prompt, max_tokens: 130, temperature: 0.8 })
    })
    if (!res.ok) return fallback
    const data = await res.json()
    return data.choices?.[0]?.message?.content?.trim() || fallback
  } catch {
    return fallback
  }
}
function npcFallback(npc, message, state) {
  const m = String(message || '').toLowerCase()
  const quest = state.questStep || 0
  const lines = {
    bernard: quest <= 0 ? 'Welcome to the North Pole, new elf! Meet me in Christmas Square and I will give you your first job.' : quest === 1 ? 'Mrs. Claus has cookies for Santa. Collect them at the bakery, then hurry to the launchpad.' : 'Christmas depends on brave elves like you. Follow the clues, speak kindly with the villagers, and bring Santa home!',
    mrsclaus: quest === 1 ? 'Of course, dear. Here is a fresh tin of star cookies for Santa. Take them straight to the launchpad.' : 'A warm cookie can solve almost any problem. Would you like to decorate one?',
    stablehand: state.hasHorseshoe ? 'That shoe belongs to Blitzen! He has been missing for days. Snowball said he was spooked near Peppermint Woods.' : 'The reindeer need brushing, feeding, and washing. Care for them well and one day they may teach you to fly.',
    bartender: 'Snowball ordered cocoa two nights ago and never returned for it. She is usually glued to Blitzen\'s stable. Strange, very strange.',
    snowball: 'You found my cocoa note? I was searching for Blitzen. He saw Jack Frost doing something suspicious by the frozen lake in Peppermint Woods.',
    tinker: m.includes('race') ? 'Beat me in a race and I will tell you what I saw. No cheating, candy-for-brains!' : 'The factory conveyor never stops, and neither does a champion racer.',
    patty: 'The mill is jammed! Crush enough candy matches and we can grind peppermint again.',
    jackfrost: 'Me? Kidnap Santa? How dramatic. Perhaps you should worry about my traps instead of asking chilly questions.',
    santa: 'Ho ho hurry! The maze shifts, Jack patrols it, and Christmas Eve is coming!'
  }
  return lines[npc] || 'The snow is sparkling tonight. What adventure brings you here?'
}

async function api(req) {
  const url = new URL(req.url)
  const pathName = url.pathname
  if (pathName === '/health') return json({ ok: true, service: 'north-pole-online' })
  if (pathName === '/api/npc-chat' && req.method === 'POST') {
    const auth = await userFromToken(req)
    if (!auth) return bad('Not signed in.', 401)
    const body = await readJson(req)
    const reply = await npcReply(body.npc, body.message, npcState(auth.user.state || {}))
    return json({ reply })
  }
  if (pathName === '/api/signup' && req.method === 'POST') {
    const body = await readJson(req)
    const username = normalizeName(body.username)
    if (!username || username.length < 3) return bad('Choose a username with at least 3 letters or numbers.')
    if (!body.password || String(body.password).length < 8) return bad('Choose a password with at least 8 characters.')
    if (await getUser(username)) return bad('That elf name is already taken.', 409)
    const salt = randomId()
    const user = {
      username,
      passHash: hashPassword(body.password, salt),
      salt,
      elf: sanitizeElf(body.elf),
      address: cottageAddress(username),
      coins: 25,
      xp: 0,
      state: { questStep: 0, inventory: [], furniture: [], cottage: [], clues: [], reindeerXp: 0, unlockedFlight: false, sleigh: { color: 'red', trim: 'gold', powerups: [] } },
      createdAt: new Date().toISOString()
    }
    const created = await store().setJSON(`user:${username}`, user, { onlyIfNew: true })
    if (created?.modified === false) return bad('That elf name is already taken.', 409)
    const token = randomId()
    await store().setJSON(`session:${token}`, { username, createdAt: Date.now() })
    return json({ token, user: safeUser(user) })
  }
  if (pathName === '/api/login' && req.method === 'POST') {
    const body = await readJson(req)
    const username = normalizeName(body.username)
    const loginKey = `login:${username}:${clientIp(req)}`
    if (rateLimited(loginKey, 5, 60000, false)) return bad('Too many password attempts. Wait a minute and try again.', 429)
    const user = await getUser(username)
    if (!user || user.passHash !== hashPassword(body.password || '', user.salt)) {
      rateLimited(loginKey, 5, 60000)
      return bad('Incorrect elf name or password.', 401)
    }
    const token = randomId()
    await store().setJSON(`session:${token}`, { username: user.username, createdAt: Date.now() })
    return json({ token, user: safeUser(user) })
  }
  if (pathName === '/api/profile' && req.method === 'GET') {
    const auth = await userFromToken(req)
    return auth ? json({ user: safeUser(auth.user) }) : bad('Not signed in.', 401)
  }
  if (pathName === '/api/save' && req.method === 'POST') {
    const auth = await userFromToken(req)
    if (!auth) return bad('Not signed in.', 401)
    const body = await readJson(req)
    const key = `user:${normalizeName(auth.user.username)}`
    const updated = await updateJson(key, auth.user, (current) => {
      const next = { ...current }
      if (body.elf) next.elf = sanitizeElf(body.elf)
      if (body.state && typeof body.state === 'object') {
        next.state = { ...body.state }
        if (current.state?.mail) next.state.mail = current.state.mail
      }
      if (Number.isFinite(body.coins)) next.coins = Math.max(0, Math.floor(body.coins))
      if (Number.isFinite(body.xp)) next.xp = Math.max(0, Math.floor(body.xp))
      next.updatedAt = new Date().toISOString()
      return next
    })
    return json({ ok: true, user: safeUser(updated) })
  }
  if (pathName === '/api/world' && req.method === 'GET') {
    const listed = await store().list()
    const cottages = []
    for (const blob of listed.blobs || []) {
      if (!blob.key.startsWith('user:')) continue
      const user = await getJson(blob.key)
      if (user) cottages.push({ username: user.username, elf: user.elf, address: user.address, cottage: user.state?.cottage || [] })
    }
    const ornaments = (await getJson('ornaments')) || []
    return json({ cottages, ornaments })
  }
  if (pathName === '/api/ornament' && req.method === 'POST') {
    const auth = await userFromToken(req)
    if (!auth) return bad('Not signed in.', 401)
    const body = await readJson(req)
    const ornament = { id: randomId(), by: auth.user.username, shape: body.shape, color: body.color, pattern: body.pattern, message: String(body.message || '').slice(0, 80), createdAt: Date.now() }
    await updateJson('ornaments', [], (ornaments) => [...ornaments.filter((o) => o.by !== auth.user.username), ornament].slice(-100))
    return json({ ok: true, ornament })
  }
  if (pathName === '/api/mail' && req.method === 'POST') {
    const auth = await userFromToken(req)
    if (!auth) return bad('Not signed in.', 401)
    const body = await readJson(req)
    const to = await getUser(body.to)
    if (!to) return bad('No elf lives at that name.', 404)
    await updateJson(`user:${normalizeName(to.username)}`, to, (current) => {
      const next = { ...current, state: { ...(current.state || {}) } }
      next.state.mail = [...(next.state.mail || []), { id: randomId(), from: auth.user.username, text: String(body.text || '').slice(0, 300), card: body.card || 'snowflake', at: Date.now() }].slice(-30)
      return next
    })
    return json({ ok: true })
  }
  if (pathName === '/api/score' && req.method === 'POST') {
    const auth = await userFromToken(req)
    if (!auth) return bad('Not signed in.', 401)
    const body = await readJson(req)
    const game = normalizeName(body.game)
    const score = Math.max(0, Math.floor(Number(body.score) || 0))
    if (!game) return bad('Missing game')
    const entry = { username: auth.user.username, score, at: Date.now() }
    const scores = await updateJson(`scores:${game}`, [], (current) => [...current, entry].sort((a, b) => b.score - a.score).slice(0, 25))
    return json({ ok: true, scores: scores.slice(0, 10) })
  }
  if (pathName === '/api/leaderboard' && req.method === 'GET') {
    const game = normalizeName(url.searchParams.get('game') || 'cocoa')
    return json({ scores: ((await getJson(`scores:${game}`)) || []).slice(0, 10) })
  }
  return bad('Not found', 404)
}

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
}
async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  let pathname
  try { pathname = decodeURIComponent(url.pathname) } catch { return false }
  if (pathname === '/') pathname = '/index.html'
  const file = path.normalize(path.join(publicDir, pathname))
  if (!file.startsWith(publicDir)) return false
  try {
    const data = await readFile(file)
    const ext = path.extname(file)
    res.writeHead(200, { 'content-type': mime[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=300' })
    res.end(data)
    return true
  } catch {
    return false
  }
}

function readRequestBody(req, limit = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }))
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

async function nodeHandler(req, res) {
  if (req.url.startsWith('/api/') || req.url === '/health') {
    try {
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readRequestBody(req)
      const response = await api(new Request(new URL(req.url, `http://${req.headers.host}`), {
        method: req.method,
        headers: req.headers,
        body
      }))
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      if (error?.statusCode !== 413) console.error(error)
      res.writeHead(error?.statusCode || 500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: error?.statusCode === 413 ? 'Request body too large' : 'North Pole server hiccup' }))
    }
    return
  }
  if (await serveStatic(req, res)) return
  const index = await readFile(path.join(publicDir, 'index.html'))
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(index)
}

const server = createServer(nodeHandler)
const wss = new WebSocketServer({ server, path: '/ws' })
const clients = new Map()
function broadcastLand(land, packet, except) {
  for (const [ws, client] of clients) {
    if (client.land === land && ws !== except && ws.readyState === ws.OPEN) ws.send(JSON.stringify(packet))
  }
}
wss.on('connection', (ws) => {
  clients.set(ws, { id: randomId(), land: 'village', x: 0, y: 0 })
  ws.on('message', async (raw) => {
    let msg
    try { msg = JSON.parse(raw) } catch { return }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof msg.type !== 'string') return
    const client = clients.get(ws)
    if (!client) return
    if (msg.type === 'hello') {
      const auth = await userFromToken(String(msg.token || ''))
      if (!auth) {
        ws.send(JSON.stringify({ type: 'auth-error' }))
        return
      }
      client.username = auth.user.username
      client.elf = sanitizeElf(auth.user.elf)
      client.land = ['village','peppermint','frost','ice'].includes(msg.land) ? msg.land : 'village'
      client.x = Math.max(0, Math.min(930, Number(msg.x) || 0))
      client.y = Math.max(0, Math.min(610, Number(msg.y) || 0))
      ws.send(JSON.stringify({ type: 'welcome', id: client.id, players: playersIn(client.land) }))
      broadcastLand(client.land, { type: 'player-joined', player: publicPlayer(client) }, ws)
    }
    if (!client.username) return
    if (msg.type === 'move') {
      const oldLand = client.land
      client.x = Math.max(0, Math.min(930, Number(msg.x) || 0)); client.y = Math.max(0, Math.min(610, Number(msg.y) || 0)); client.land = ['village','peppermint','frost','ice'].includes(msg.land) ? msg.land : client.land; client.action = ['walk','launchpad','fly','race'].includes(msg.action) ? msg.action : 'walk'
      if (oldLand !== client.land) broadcastLand(oldLand, { type: 'player-left', id: client.id })
      broadcastLand(client.land, { type: 'player-move', player: publicPlayer(client) }, ws)
    }
    if (msg.type === 'chat') {
      broadcastLand(client.land, { type: 'chat', from: client.username, text: String(msg.text || '').slice(0, 140), at: Date.now() })
    }
    if (msg.type === 'race-state') {
      broadcastLand('frost', { type: 'race-state', username: client.username, lane: msg.lane, progress: msg.progress, finished: !!msg.finished }, ws)
    }
  })
  ws.on('close', () => {
    const client = clients.get(ws)
    clients.delete(ws)
    if (client?.land) broadcastLand(client.land, { type: 'player-left', id: client.id })
  })
})
function publicPlayer(client) {
  return { id: client.id, username: client.username, elf: client.elf, land: client.land, x: client.x, y: client.y, action: client.action }
}
function playersIn(land) {
  return [...clients.values()].filter((c) => c.land === land && c.username).map(publicPlayer)
}

server.listen(port, () => {
  console.log(`North Pole Online listening on http://localhost:${port}`)
})

export default server
export const config = { path: ['/api/*', '/ws', '/health'] }
