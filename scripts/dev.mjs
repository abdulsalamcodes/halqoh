// Starts every Maqsid app together so links between them work locally.
// Open the landing at http://localhost:5170
import { spawn } from 'node:child_process'
import { APPS, DEV_PORTS } from '../packages/shared/src/apps.js'

const ids = ['home', ...APPS.map(a => a.id)]
const colors = [33, 32, 35, 36, 34, 31]
const children = ids.map((id, i) => {
  const child = spawn('npm', ['run', 'dev', '-w', `@maqsid/${id}`], { stdio: ['ignore', 'pipe', 'pipe'] })
  const tag = `\x1b[${colors[i % colors.length]}m${id.padEnd(8)}\x1b[0m│ `
  const pipe = stream => stream.on('data', buf => {
    for (const line of buf.toString().split('\n')) if (line.trim()) process.stdout.write(tag + line + '\n')
  })
  pipe(child.stdout)
  pipe(child.stderr)
  return child
})

console.log(`\n  Maqsid → http://localhost:${DEV_PORTS.home}\n`)

const stop = () => { children.forEach(c => c.kill()); process.exit() }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
