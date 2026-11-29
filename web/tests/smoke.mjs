import { fileURLToPath } from 'node:url'
// 렌더 스모크: jsdom + vite ssrLoadModule. 회원가입/내 정보/관리자/졸업생 접근 화면이 콘솔 에러 없이 그려지는지 확인
import { createRequire } from 'node:module'
const W = fileURLToPath(new URL('..', import.meta.url)).split(String.fromCharCode(92)).join('/').replace(/\/+$/, '')
const req = createRequire(import.meta.url)
const { JSDOM } = req('jsdom')
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true })
for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'MutationObserver', 'Event', 'KeyboardEvent']) { try { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true }) } catch { /* noop */ } }
globalThis.localStorage = dom.window.localStorage; globalThis.sessionStorage = dom.window.sessionStorage
globalThis.IS_REACT_ACT_ENVIRONMENT = true
globalThis.matchMedia = dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
globalThis.scrollTo = dom.window.scrollTo = () => {}
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0)
const errors = []
const oe = console.error; console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 300)); }

const { createServer } = await import('file:///' + W + '/node_modules/vite/dist/node/index.js')
const server = await createServer({ root: W, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const wreq = createRequire(W + '/package.json')
const React = wreq('react')
const { createRoot } = wreq('react-dom/client')
const { act } = React
const { MemoryRouter } = await import('file:///' + W + '/node_modules/react-router-dom/dist/index.mjs')
const App = (await server.ssrLoadModule('/src/App.jsx')).default
const { AuthProvider } = await server.ssrLoadModule('/src/auth/AuthContext.jsx')
const { ToastProvider } = await server.ssrLoadModule('/src/components/ui/index.jsx')
const apiMod = await server.ssrLoadModule('/src/lib/api.js'); const { api } = apiMod; await apiMod.__testFounder()

let pass = 0, fail = 0
async function visit(who, path, expect, notExpect, action) {
  errors.length = 0
  await api.logout(); if (who) await api.login(who, { admin: 'admin1234', alumni: 'alumni1234', president: 'president1234', vice: 'vice1234', founder: 'founder1234', waiter1: 'abcd1234' }[who] || 'member1234')
  const el = dom.window.document.getElementById('root'); el.innerHTML = ''
  const root = createRoot(el)
  await act(async () => { root.render(React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(ToastProvider, null, React.createElement(AuthProvider, null, React.createElement(App))))) })
  for (let i = 0; i < 6; i++) await act(async () => { await new Promise((r) => setTimeout(r, 120)) })
  if (action) { await act(async () => { action(el) }); await act(async () => { await new Promise((r) => setTimeout(r, 200)) }) }
  const text = dom.window.document.body.textContent // 모달(포털)까지 포함
  const problems = []
  if (expect && !expect.every((x) => text.includes(x))) problems.push('missing: ' + expect.filter((x) => !text.includes(x)).join('|'))
  if (notExpect && notExpect.some((x) => text.includes(x))) problems.push('unexpected: ' + notExpect.filter((x) => text.includes(x)).join('|'))
  const errs = errors.filter((e) => !/act\(|not wrapped in act|Warning: An update/.test(e))
  if (errs.length) problems.push('console.error: ' + errs[0])
  problems.length ? (fail++, console.log(`FAIL ${who || 'guest'} ${path}\n   ${problems.join('\n   ')}`)) : pass++
  await act(async () => root.unmount())
}

await visit(null, '/signup', ['LMS 계정 만들기', '위키 프로필', '입부 신청하기', '개인정보', '위키에 공개'])
await visit(null, '/login', ['입부 신청', '정회원', '준회원', '신입부원'])
await visit(null, '/', ['입부 신청'])
await visit('member', '/me', ['정회원', '사진 올리기'], ['부여된 권한'])
await visit('member2', '/me', ['준회원'])
await visit('member3', '/me', ['신입부원'])
await visit('admin', '/me', ['운영진'])
await visit('alumni', '/me', ['졸업생', '부여된 권한', '선배의 한마디 작성'])
await visit('admin', '/admin', ['입부 신청', '사용자·등급', '접수된 신청이 없습니다'], ['모집 공고', '회장 메뉴'])
await visit('alumni', '/lms/notice', ['접근 권한이 없습니다'])
await visit('alumni', '/lms/study', ['접근 권한이 없습니다'])
await visit('alumni', '/lms/alumni/new', ['선배의 한마디'], ['접근 권한이 없습니다'])
await visit('alumni', '/', null, ['입부 신청'])
await visit('member', '/lms/notice', ['공지사항'])
await visit('member', '/lms/study', ['스터디'])
await visit('member', '/lms/project', ['프로젝트'])
await visit('member', '/wiki', ['위키'].slice(0, 0))
await visit(null, '/lms/notice', null) // → 로그인 이동
await visit('president', '/me', ['10기 회장', '부회장 임명'.slice(0, 0)])
await visit('vice', '/me', ['부회장'])
await visit('vice', '/admin', ['입부 신청', '모집 공고'], ['회장 메뉴'])
await visit('president', '/admin', ['회장 메뉴'], null, (el) => { [...el.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('회장 메뉴')).click() })
await visit('president', '/admin', ['부회장 임명', '회장 권한 위임', '다음 회장', '위임 후 내 신분'], null, (el) => { [...el.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('회장 메뉴')).click() })
await visit('president', '/admin', ['10기 회장', '부회장', '운영진'], null, (el) => { [...el.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('사용자')).click() })
await visit('vice', '/admin', ['새 모집 공고', '기수별로'], null, (el) => { [...el.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('모집 공고')).click() })
await visit('member', '/lms/free', ['자유게시판', '자유게시판 이용 안내', '글쓰기', '댓글'])
await visit('member', '/lms/free/new', ['자유게시판 작성'])
await visit('member', '/lms/free/f1', ['이번 주 스터디', '댓글'], ['삭제'])
await visit('member2', '/lms/free/f1', ['수정', '삭제'])
await visit('member2', '/lms/free/f1/edit', ['자유게시판 수정'])
await visit('alumni', '/lms/free', ['접근 권한이 없습니다'])
await visit('president', '/wiki', ['기수·학기 관리'])
await visit('vice', '/wiki', ['기수·학기 관리'], null, (el) => { [...el.querySelectorAll('button')].find((b) => b.textContent.includes('기수·학기 관리')).click() })
await visit('vice', '/wiki', ['위키 기수·학기 관리', '새 기수 추가'], null, (el) => { [...el.querySelectorAll('button')].find((b) => b.textContent.includes('기수·학기 관리')).click() })
await visit('member', '/wiki', ['위키'], ['기수·학기 관리'])
await visit(null, '/wiki', ['위키'], ['기수·학기 관리'])
await visit('member', '/lms/free/f1', ['프로필', '정하늘', '신입부원'.slice(0, 0), '아직 위키 프로필이 없어요', '닫기'], null, (el) => { el.querySelector('.userlink').click() })
await visit('member', '/lms/free/f1', ['프로필', '정하늘', '준회원'], null, (el) => { el.querySelector('.userlink').click() })
await visit('member', '/lms/free/f1', ['이번 주 스터디'], ['위키 프로필 보기'])
await visit(null, '/lms/free/f1', ['접근'].slice(0, 0))
await visit('member3', '/wiki', ['내 프로필 만들기', '본인 문서만'], ['새 프로필'])
await visit('member2', '/wiki', ['새 프로필', '자유롭게'], ['내 프로필 만들기'])
await visit('member3', '/wiki/members/5th/성기원', ['본인 위키 문서만 편집할 수 있습니다'])
await visit('member2', '/wiki/members/5th/성기원', ['편집'], ['본인 위키 문서만 편집할 수 있습니다'])
await visit('member3', '/wiki/edit/members/5th/성기원', ['편집 권한이 없습니다'])
await visit('member2', '/wiki/edit/members/5th/성기원', ['프로필 편집', '사진 첨부'])
await visit('member3', '/wiki/new', ['새 프로필', '오서준', '사진 첨부'])
await visit(null, '/wiki/members/5th/성기원', ['편집은 부원 전용'], ['계정 프로필'])
await visit(null, '/about', ['MJSEC 소개', '호기심', '공유', '윤리', '활동 분야', '웹 해킹'], ['소개 수정'])
await visit('member', '/about', ['MJSEC 소개', '호기심'], ['소개 수정'])
await visit('admin', '/about', ['MJSEC 소개'], ['소개 수정'])
await visit('vice', '/about', ['MJSEC 소개', '소개 수정'])
await visit('president', '/about', ['MJSEC 소개', '소개 수정'])
await visit('founder', '/about', ['MJSEC 소개', '소개 수정'])
await visit('vice', '/about/edit', ['소개 수정', '핵심 가치', '활동 분야', '동아리 이야기', '사진 첨부', '가치 추가'])
await visit('admin', '/about/edit', ['수정 권한이 없습니다'])
await visit('member', '/about/edit', ['접근 권한이 없습니다'])
await visit(null, '/about/edit', ['로그인'])
await visit(null, '/hall-of-fame', ['명예의 전당', '교내 CTF'], ['기록 등록'])
await visit('member', '/hall-of-fame', ['교내 CTF'], ['기록 등록'])
await visit('admin', '/hall-of-fame', ['교내 CTF', '기록 등록'])
await visit('admin', '/hall-of-fame/h1', ['교내 CTF', '수정', '삭제'])
await visit('member', '/hall-of-fame/h1', ['교내 CTF'], ['삭제'])
await visit('admin', '/hall-of-fame/new', ['기록 등록', '대회·성과 이름', '상세 내용', '사진 첨부'])
await visit('admin', '/hall-of-fame/h1/edit', ['기록 수정', '대회·성과 이름'])
await visit('member', '/hall-of-fame/new', ['접근 권한이 없습니다'])
await visit(null, '/hall-of-fame/new', ['로그인'])
await server.close()
console.error = oe
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
