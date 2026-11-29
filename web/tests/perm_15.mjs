import { createRequire } from 'node:module'
const req = createRequire(import.meta.url); const { JSDOM } = req('jsdom'); const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' })
globalThis.window = dom.window; globalThis.document = dom.window.document
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api } = await import(B + 'lib/api.js')
await (await import(new URL('../src/lib/api.js', import.meta.url).href)).__testFounder()
let pass = 0, fail = 0
const ok = (n, c) => { c ? pass++ : (fail++, console.log('  FAIL:', n)) }
const throws = async (n, fn, st) => { try { await fn(); fail++; console.log('  FAIL (no error):', n) } catch (e) { (st ? e.status === st : true) ? pass++ : (fail++, console.log('  FAIL status', n, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234', vice: 'vice1234', founder: 'founder1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const raw = () => JSON.parse(store['mjsec.mock.v1'])
const IDS = { member: 'u2', member2: 'u4', member3: 'u5' }

console.log('— 프로필 링크 / 내 활동')
await as('member'); let u = await api.updateProfile({ links: [{ label: ' 블로그 ', url: 'https://blog.example.com/me' }, { label: '', url: 'http://example.org/x' }] })
ok('링크 저장·정리', u.links.length === 2 && u.links[0].label === '블로그' && u.links[1].label === 'example.org')
await throws('javascript: 링크', () => api.updateProfile({ links: [{ label: 'x', url: 'javascript:alert(1)' }] }), 400); await throws('data: 링크', () => api.updateProfile({ links: [{ label: 'x', url: 'data:text/html,hi' }] }), 400)
await throws('7개', () => api.updateProfile({ links: Array.from({ length: 7 }, (_, i) => ({ label: 'a', url: `https://a.com/${i}` })) }), 400)
u = await api.updateProfile({ links: [] }); ok('링크 삭제', u.links.length === 0); await api.updateProfile({ links: [{ label: 'gh', url: 'https://github.com/x' }] })
const act = await api.myActivity(); ok('내 활동: 스터디·프로젝트·워게임', Array.isArray(act.studies) && Array.isArray(act.projects) && typeof act.wargame.points === 'number' && act.studies.length > 0)
await as('member2'); const pg = await api.profileGet('u2'); ok('프로필 모달: 링크·활동', pg.links.length === 1 && pg.activity && pg.activity.studies.length > 0)
await api.logout(); await throws('비로그인은 내 활동 불가', () => api.myActivity(), 401)

console.log('— 세션 / 로그인 잠금 / 해시')
store['mjsec.session.v1'] = JSON.stringify({ id: 'u1' }); await throws('at 없는 위조 세션 거부', () => api.users(), 403)
store['mjsec.session.v1'] = JSON.stringify({ id: 'u1', at: Date.now() - 8 * 864e5 }); await throws('만료 세션 거부', () => api.users(), 403)
await api.logout()
for (let i = 0; i < 5; i++) await throws(`오답 ${i + 1}`, () => api.login('member3', 'nope' + i), 401)
await throws('5회 실패 후 잠금(올바른 비밀번호도 거부)', () => api.login('member3', 'member1234'), 429)
await api.login('member', 'member1234'); ok('다른 계정은 영향 없음', true)
await as('admin'); const unl = await api.resetPassword('u5'); await api.login('member3', unl.temp); await api.changePassword({ current: unl.temp, next: 'member1234' }); ok('비밀번호 초기화는 잠금도 해제', true)
const mu = raw().users.find((x) => x.username === 'member'); ok('로그인 성공 시 평문/구 해시가 PBKDF2 로 업그레이드', mu.pwHash?.startsWith('pbkdf2$') && !mu.password)
await api.login('member', 'member1234'); ok('PBKDF2 해시로 재로그인', true); await throws('PBKDF2 오답', () => api.login('member', 'x'), 401)

console.log('— 과제 제출')
await as('admin'); const st = (await api.studies())[0]
await throws('없는 스터디에 과제', () => api.createAssignment({ studyId: 'zzz', title: 'xx', due: new Date(Date.now() + 1e8).toISOString() }), 404); await throws('마감일 형식', () => api.createAssignment({ studyId: st.id, title: 'xx', due: 'abc' }), 400)
await api.createAssignment({ studyId: st.id, title: '보안 과제', due: new Date(Date.now() + 1e8).toISOString(), week: 1, evil: 'x' }); const asg = (await api.assignments(st.id)).find((a) => a.title === '보안 과제'); ok('허용 필드만 저장', !('evil' in asg))
const cands = Object.entries(IDS).map(([n, id]) => ({ n, id })); const partUser = cands.find((x) => st.members.some((m) => m.userId === x.id)); const outsider = cands.find((x) => !st.members.some((m) => m.userId === x.id))
if (outsider) { await as(outsider.n); await throws('비참여자 제출 불가', () => api.submit(asg.id, { text: 'x' }), 403) } else console.log('  (outsider 없음)')
await as(partUser.n); await api.submit(asg.id, { text: '내 답', score: 100, feedback: '만점', status: 'reviewed', userId: 'u1', userName: '해커', id: 'x' })
await as('admin'); const sb = (await api.assignments(st.id)).find((a) => a.id === asg.id).submissions.find((x) => x.userId === partUser.id)
ok('점수·피드백·소유자 주입 차단', sb && sb.score === undefined && sb.feedback === undefined && sb.status === 'submitted' && sb.userId === partUser.id && sb.id !== 'x')
await as(partUser.n); await throws('없는 과제 404', () => api.submit('nope', { text: 'x' }), 404); await throws('빈 제출', () => api.submit(asg.id, {}), 400); await throws('javascript 링크', () => api.submit(asg.id, { link: 'javascript:1' }), 400); await throws('실행 파일명', () => api.submit(asg.id, { fileName: 'a.exe' }), 400)
await as('admin'); await throws('점수 범위', () => api.feedback(sb.id, { score: 1000 }), 400); await throws('없는 제출물', () => api.feedback('nope', { score: 1 }), 404); await api.feedback(sb.id, { score: 90, feedback: '좋아요' }); ok('운영진 채점', true)
await as(partUser.n); await api.submit(asg.id, { text: '재제출' }); await as('admin'); ok('재제출하면 점수 초기화(다시 검토)', (await api.assignments(st.id)).find((a) => a.id === asg.id).submissions.find((x) => x.userId === partUser.id).score === undefined)

console.log('— 자료실')
await as('member3'); await throws('필드 누락', () => api.libraryAdd({ title: 'x' }), 400); await throws('실행 파일', () => api.libraryAdd({ title: '제목입니다', fileName: 'a.exe', size: 1 }), 400); await throws('용량 초과', () => api.libraryAdd({ title: '제목입니다', fileName: 'a.pdf', size: 99e6 }), 400)
await api.libraryAdd({ title: '정상 자료', desc: 'd', cat: 'hack', tags: 5, public: true, fileName: 'a.pdf', size: 10, views: 9999, authorId: 'u1' })
await as('member'); const lib = await api.libraryList({ tag: 'a' }); ok('tags 비배열이 목록을 깨지 않음', Array.isArray(lib)); const li = (await api.libraryList({})).find((x) => x.title === '정상 자료')
ok('허용 필드만(공개·조회수·작성자 주입 차단, 분류 보정)', li.public === false && li.views === 0 && li.authorId === 'u5' && li.cat === 'study' && Array.isArray(li.tags) && li.tags.length === 0)
await api.logout(); await throws('비로그인 조회수', () => api.libraryView(li.id), 401); await as('admin'); await api.libraryAdd({ title: '공개 자료', fileName: 'a.pdf', size: 1, public: true }); ok('운영진은 공개 가능', (await api.libraryList({})).find((x) => x.title === '공개 자료').public === true)

console.log('— 위키')
await as('member3'); await throws('임의 기수 폴더(zzz)', () => api.wikiSave({ path: 'members/zzz/오서준', title: '오서준', body: 'b', isNew: true }), 400)
await as('member'); await throws('본문 객체', () => api.wikiSave({ path: 'members/5th/객체', title: '객체', body: { a: 1 }, isNew: true }), 400); await throws('경로와 제목 불일치', () => api.wikiSave({ path: 'members/5th/가', title: '나', body: 'b', isNew: true }), 400)
await throws('없는 기수 생성은 회장단만', () => api.wikiSave({ path: 'members/77th/새사람', title: '새사람', body: 'b', isNew: true }), 403)
await as('president'); await api.wikiSave({ path: 'members/77th/새사람', title: '새사람', body: 'b', isNew: true }); ok('회장은 새 기수에 문서 생성', true)

console.log('— 댓글 대상')
await as('member'); await throws('없는 글', () => api.commentAdd('alumni:없는글', 'hi'), 404); await throws('긴 target', () => api.commentAdd('notice:' + 'x'.repeat(5000), 'hi'), 404); await throws('이상한 형식', () => api.commentAdd('../etc', 'hi'), 404)
await api.commentAdd('notice:p1', '정상 댓글'); ok('존재하는 글에는 가능', true)

console.log('— 입부 신청 내용 정리(공개 위키 스팸 방지)')
await api.logout(); const rinfo = await api.recruitInfo(); const round = rinfo.rounds.find((r) => r.status === 'open')
const ap = await api.recruitApply({ roundId: round.id, username: 'spamtest', name: '스팸봇', studentNo: '31000001', dept: 'x', phone: '010', motive: 'x', password: 'Spam!pass1234x', consent: true, wikiConsent: true, wiki: { intro: '안녕 [클릭](https://evil.example/p) ![i](https://evil.example/i.gif) <script>x</script> www.evil.example', github: 'abc' } })
const pgw = await api.wikiGet(ap.wikiPath); ok('위키 본문에 외부 링크·이미지·HTML 없음', !/evil\.example|<script|!\[|\]\(https:\/\/evil/.test(pgw.body) && !/img\.shields\.io/.test(pgw.body) && /\[GitHub\]\(https:\/\/github\.com\/abc\)/.test(pgw.body))

console.log('— 비밀번호 초기화 / 탈퇴 / 창립자 이전')
await as('admin'); await throws('운영진이 부회장 초기화 불가', () => api.resetPassword('u7'), 403); await throws('자기 자신', () => api.resetPassword('u1'))
const rp = await api.resetPassword('u5'); ok('임시 비밀번호 발급(13자)', /^[A-Za-z0-9]{13}$/.test(rp.temp))
await as('president'); const rp2 = await api.resetPassword('u2'); await api.login('member', rp2.temp); await throws('임시 비밀번호 상태에서는 다른 기능 차단', () => api.studies(), 403)
await throws('정책 위반 새 비밀번호', () => api.changePassword({ current: rp2.temp, next: 'abc' }), 400); await api.changePassword({ current: rp2.temp, next: 'Newpass12345' }); ok('변경하면 해제', !!(await api.studies()))
await api.logout(); await throws('옛 비밀번호 불가', () => api.login('member', 'member1234'), 401); await api.login('member', 'Newpass12345')
await as('president'); await throws('회장은 탈퇴 불가', () => api.withdrawMe('president1234'), 409)
await as('member2'); await throws('탈퇴: 비밀번호 확인', () => api.withdrawMe('wrong'), 403)
await api.withdrawMe('member1234'); ok('탈퇴 즉시 세션 종료', (await api.refreshMe()) === null)
await throws('탈퇴 계정 로그인 불가', () => api.login('member2', 'member1234'), 401)
const r2 = raw(); const wu = r2.users.find((x) => x.id === 'u4'); ok('개인정보 삭제', wu.role === 'withdrawn' && wu.name === '탈퇴한 회원' && !wu.studentNo && !wu.photo && !wu.pwHash && !wu.dept && !wu.bio && !wu.links)
ok('댓글은 익명으로 남음', r2.comments.filter((c) => c.userId === 'u4').every((c) => c.author === '탈퇴한 회원'))
await as('founder'); await throws('창립자가 회장에게 넘길 수 없음', () => api.transferFounder('u6'), 400); await api.transferFounder('u7'); const old = await api.refreshMe(); ok('창립자 이전: 이전 창립자는 운영진', old.role === 'admin' && !old.post)
await as('vice'); ok('새 창립자', (await api.refreshMe()).post === 'founder')
await as('founder'); await throws('이전 창립자는 회장 지정 불가', () => api.transferPresidency('u2', { term: 12, formerRole: 'member' }), 403)

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
