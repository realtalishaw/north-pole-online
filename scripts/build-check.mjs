import { execFileSync } from 'node:child_process'
import { readdirSync, statSync, existsSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const required = ['public/index.html','public/styles.css','public/game.js','public/sprites.js','public/audio.js','public/minigames.js','netlify/server/index.mjs','netlify.toml']
for (const file of required) {
  if (!existsSync(path.join(root,file))) throw new Error(`Missing ${file}`)
}
for (const file of required.filter(f => f.endsWith('.js') || f.endsWith('.mjs'))) {
  execFileSync(process.execPath, ['--check', path.join(root,file)], { stdio: 'inherit' })
}
console.log('Build check passed: all game and server files are present and syntactically valid.')
