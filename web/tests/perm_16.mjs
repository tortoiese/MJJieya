import { createRequire } from 'node:module'
const req = createRequire(import.meta.url); const { JSDOM } = req('jsdom'); const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' })
globalThis.window = dom.window; globalThis.document = dom.window.document
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const mod = await import(new URL('../src/lib/api.js', import.meta.url).href); const { api } = mod; await mod.__testFounder()
let pass = 0, fail = 0
const ok = (n, c) => { c ? pass++ : (fail++, console.log('  FAIL:', n)) }
const throws = async (n, fn, st) => { try { await fn(); fail++; console.log('  FAIL (no error):', n) } catch (e) { (st ? e.status === st : true) ? pass++ : (fail++, console.log('  FAIL status', n, e.status, e.message)) } }
const PW = { admin: 'admin1234', founder: 'founder1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')

console.log('— 스터디 열람: 신입 / 준회원 / 정회원 / 운영진')
await as('member3') // 오서준: 신입부원
const mine = await api.studies(); const all = await (async () => { await as('admin'); return api.studies() })()
ok('운영진은 전체 열람', all.length >= 2)
await as('member3'); ok('신입은 내가 참여한 스터디만', mine.every((s) => s.myRole) && mine.length < all.length)
const other = all.find((s) => !s.myRole && !mine.some((m) => m.id === s.id))
await throws('신입: 미참여 스터디 상세 403', () => api.study(other.id), 403)
await throws('신입: 미참여 스터디 과제 403', () => api.assignments(other.id), 403)
await throws('신입: 직접 신청 403', () => api.studyApply(other.id, '신청'), 403)
await as('admin'); await api.studyCreate({ title: '신규 스터디', field: '웹', gen: 9, mentorId: 'u2' })
await as('member2') // 정하늘: 준회원
const l2 = await api.studies(); ok('준회원은 전체 열람', l2.length === all.length + 1)
const tgt = l2.find((s) => !s.myRole && s.status === 'open')
if (tgt) { await api.studyApply(tgt.id, '신청합니다'); ok('준회원 자유 신청', true) } else ok('신청 가능한 스터디 있음', false)
await as('member'); ok('정회원 전체 열람', (await api.studies()).length === all.length + 1)

console.log('— 운영진: 스터디 수정·삭제·인원관리')
await as('admin'); const s0 = all[0]
await api.studyUpdate(s0.id, { title: '수정된 제목', status: 'closed' }); ok('운영진 스터디 수정', (await api.study(s0.id)).title === '수정된 제목')
await as('member3'); await throws('멘토 아닌 신입이 수정 403', () => api.studyUpdate(s0.id, { title: 'hack' }), 403)
await as('admin'); await throws('멘토는 삭제 불가(운영진 전용)·일반부원 삭제 403', async () => { await as('member'); await api.studyDelete(s0.id) }, 403)
await as('admin'); await api.studyDelete(s0.id); ok('운영진 삭제', !(await api.studies()).some((s) => s.id === s0.id))

console.log('— 활동 이력: 멘토/멘티, PM/PL')
await as('member'); const a = await api.myActivity()
ok('스터디 역할(멘토/멘티)·기수 포함', a.studies.length > 0 && a.studies.every((s) => ['mentor', 'mentee'].includes(s.role) && 'gen' in s))
await as('member2'); const b = await api.myActivity()
ok('프로젝트 역할 PM/PL/MEMBER·시작일', b.projects.length > 0 && b.projects.every((p) => ['PM', 'PL', 'MEMBER'].includes(p.role) && p.startDate) && b.projects.some((p) => p.role === 'PL' || p.role === 'PM'))

console.log('— 대표 이미지 / 모집')
const PNG = 'data:image/png;base64,iVBORw0KGgo='
await as('admin')
const mk = await api.studyCreate({ title: '대표이미지 스터디', field: '웹', gen: 9, mentorId: 'u2', cover: PNG, recruiting: false })
let cs = await api.study(mk.id); ok('대표 이미지 저장', cs.cover === PNG && cs.recruiting === false)
await throws('이미지가 아닌 cover 거부', () => api.studyUpdate(mk.id, { cover: 'data:text/html;base64,PHNjcmlwdD4=' }), 400)
await throws('외부 URL cover 거부', () => api.studyUpdate(mk.id, { cover: 'https://evil.example/x.png' }), 400)
await as('member2'); await throws('모집 중이 아니면 신청 409', () => api.studyApply(mk.id, 'hi'), 409)
await as('admin'); await api.studyUpdate(mk.id, { recruiting: true, recruitNote: '화요일 저녁' }); ok('모집 열기', (await api.study(mk.id)).recruiting === true)
await as('member2'); await api.studyApply(mk.id, 'hi'); ok('모집 중이면 준회원 신청', true)
await as('admin'); await api.studyUpdate(mk.id, { cover: '' }); ok('대표 이미지 삭제', (await api.study(mk.id)).cover === '')
await api.studyUpdate(mk.id, { status: 'closed' }); ok('종료하면 모집도 닫힘', (await api.study(mk.id)).recruiting === false)
await as('member3'); await throws('신입은 모집 스터디에도 신청 불가', () => api.studyApply(l2.find((x) => x.status === 'open').id, 'hi'), 403)

console.log('— 창립자 이종윤')
await as('founder'); const pg = await api.profileGet('u8')
ok('창립자 이름·위키 연결', pg.name === '이종윤' && pg.wikiPath === 'members/1st/이종윤')
console.log(`perm_16: ${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0)
