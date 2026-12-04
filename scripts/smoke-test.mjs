import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'

const port = 8891
const child = spawn(process.execPath, ['netlify/server/index.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore','pipe','pipe'] })
const wait = () => new Promise((resolve, reject) => {
  const started = Date.now()
  const tick = async () => {
    try { const r = await fetch(`http://localhost:${port}/health`); if (r.ok) return resolve() } catch {}
    if (Date.now() - started > 8000) return reject(new Error('server did not start'))
    setTimeout(tick, 150)
  }
  tick()
})
try {
  await wait()
  const username = `testelf${Date.now().toString().slice(-8)}`
  const signup = await fetch(`http://localhost:${port}/api/signup`, { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ username, password: 'testpass', elf: { skin: 1, hat: 'santa' } }) })
  assert.equal(signup.status, 200)
  const account = await signup.json()
  assert.ok(account.token)
  assert.equal(account.user.username, username)
  const save = await fetch(`http://localhost:${port}/api/save`, { method: 'POST', headers: {'content-type':'application/json','x-session-token':account.token}, body: JSON.stringify({ coins: 42, state: { questStep: 1, furniture: ['tree'], cottage: [] } }) })
  assert.equal(save.status, 200)
  const profile = await fetch(`http://localhost:${port}/api/profile?token=${account.token}`)
  const profileData = await profile.json()
  assert.equal(profileData.user.coins, 42)
  const world = await fetch(`http://localhost:${port}/api/world`)
  assert.equal(world.status, 200)
  const html = await fetch(`http://localhost:${port}/`)
  assert.equal(html.status, 200)
  assert.match(await html.text(), /North Pole Online/)
  console.log('Smoke test passed: signup, save, profile, world, and static page all work.')
} finally {
  child.kill()
}
