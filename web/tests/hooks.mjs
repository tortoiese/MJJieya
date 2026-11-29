// 테스트 전용: api.js 의 동적 import('../data/wiki.json') 을 Node 에서도 허용한다(Vite 에서는 기본 지원).
// JSON 을 ES 모듈로 감싸서 돌려주면 import 속성 검사를 받지 않는다.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
export async function load(url, context, nextLoad) {
  if (url.endsWith('.json')) return { format: 'module', source: `export default ${await readFile(fileURLToPath(url), 'utf8')}`, shortCircuit: true }
  return nextLoad(url, context)
}
