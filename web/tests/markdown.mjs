import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const W = fileURLToPath(new URL('..', import.meta.url)).split(String.fromCharCode(92)).join('/').replace(/\/+$/, '')
const req = createRequire(import.meta.url); const { JSDOM } = req('jsdom'); const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' })
for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Node']) { try { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true }) } catch {} }
const store = {}; globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const { createServer } = await import('file:///' + W + '/node_modules/vite/dist/node/index.js')
const server = await createServer({ root: W, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const wreq = createRequire(W + '/package.json'); const React = wreq('react'); const { renderToString } = wreq('react-dom/server')
const { MemoryRouter } = await import('file:///' + W + '/node_modules/react-router-dom/dist/index.mjs')
const { Markdown } = await server.ssrLoadModule('/src/components/ui/index.jsx')
const html = (md) => renderToString(React.createElement(MemoryRouter, null, React.createElement(Markdown, { text: md })))
let pass = 0, fail = 0; const ok = (n, c) => { c ? pass++ : (fail++, console.log('FAIL', n)) }
const t = (md) => html(md)
ok('외부 이미지 src 제거', !/evil\.example/.test(t('![x](https://evil.example/p.gif)')))
ok('외부 비디오 src 제거', !/evil\.example/.test(t('<video src="https://evil.example/a.mp4" autoplay></video>')))
ok('프로토콜 상대 //evil 이미지 제거', !/evil\.example/.test(t('<img src="//evil.example/a.png">')))
ok('같은 사이트 이미지 유지', /src="\/wiki-assets\/a\.png"/.test(t('<img src="/wiki-assets/a.png">')))
ok('data:image 유지', /src="data:image\/png;base64,AAAA"/.test(t('<img src="data:image/png;base64,AAAA">')))
ok('data:image/svg+xml 제거', !/data:image\/svg/.test(t('<img src="data:image/svg+xml;base64,PHN2Zz4=">')))
ok('외부 링크는 새 창 + noopener', /target="_blank"/.test(t('[a](https://x.example)')) && /rel="noopener noreferrer"/.test(t('[a](https://x.example)')))
ok('//evil 링크도 noopener', /rel="noopener noreferrer"/.test(t('<a href="//evil.example" target="_blank">x</a>')))
ok('javascript: 제거', !/javascript:/.test(t('[x](javascript:alert(1))')))
ok('svg image 외부 href 제거', !/evil\.example/.test(t('<svg><image href="https://evil.example/a.png"/></svg>')))
console.log(`${pass} passed, ${fail} failed`); await server.close(); process.exit(fail ? 1 : 0)
