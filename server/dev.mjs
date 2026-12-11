import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const node = process.execPath
const api = spawn(node, [path.join(root, 'server', 'index.js')], { cwd: root, stdio: 'inherit', env: { ...process.env, API_PORT: process.env.API_PORT || '7101' } })
const viteArgs = [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', '0.0.0.0', ...process.argv.slice(2)]
const vite = spawn(node, viteArgs, { cwd: root, stdio: 'inherit', env: process.env })
let closing = false
function shutdown(code = 0) {
  if (closing) return
  closing = true
  api.kill('SIGTERM')
  vite.kill('SIGTERM')
  setTimeout(() => process.exit(code), 120).unref()
}
api.on('exit', code => { if (!closing && code) shutdown(code) })
vite.on('exit', code => shutdown(code || 0))
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
