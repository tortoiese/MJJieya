// 전체 테스트 실행: node tests/run-all.mjs  (npm test)
// 각 파일은 별도 프로세스로 돌린다. 하나라도 실패하면 종료 코드 1.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('.', import.meta.url))
const files = readdirSync(dir).filter((f) => /^(perm_\d+|markdown|smoke)\.mjs$/.test(f)).sort()
let bad = 0
for (const f of files) {
  const r = spawnSync(process.execPath, ['--import', './register.mjs', f], { cwd: dir, encoding: 'utf8', timeout: 300000 })
  const tail = (r.stdout || '').trim().split('\n').filter((l) => /passed|FAIL/.test(l)).slice(-3).join(' | ') || (r.stderr || '').trim().split('\n')[0]
  console.log(`${r.status === 0 ? 'PASS' : 'FAIL'}  ${f.padEnd(14)} ${tail}`)
  if (r.status !== 0) bad++
}
console.log(bad ? `\n${bad}개 파일 실패` : '\n모두 통과')
process.exit(bad ? 1 : 0)
