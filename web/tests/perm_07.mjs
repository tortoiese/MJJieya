// 7차: 자유게시판 / 입부 신청(계정+위키) / 기수별 모집 공고 / 위키 기수 관리
const store = {}
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v) }, removeItem: (k) => { delete store[k] } }
const B = new URL('../src/', import.meta.url).href
const { api, session } = await import(B + 'lib/api.js')
await (await import(new URL('../src/lib/api.js', import.meta.url).href)).__testFounder()
const G = await import(B + 'config/grade.js')
let pass = 0, fail = 0
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log('  FAIL:', name)) }
const throws = async (name, fn, status) => { try { await fn(); fail++; console.log('  FAIL (no error):', name) } catch (e) { (status ? e.status === status : true) ? pass++ : (fail++, console.log('  FAIL status', name, e.status, e.message)) } }
const PW = { admin: 'admin1234', president: 'president1234', vice: 'vice1234', founder: 'founder1234', alumni: 'alumni1234' }
const as = (u) => api.login(u, PW[u] || 'member1234')
const pad = (n) => String(n).padStart(2, '0')
const ds = (off) => { const d = new Date(Date.now() + off * 86400000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

// =================== 자유게시판 ===================
console.log('— 자유게시판: 접근')
await api.logout(); await throws('비로그인 목록 401', () => api.boardList('free'), 401)
await as('alumni'); await throws('졸업생(미부여) 열람 403', () => api.boardList('free'), 403); await throws('졸업생(미부여) 작성 403', () => api.boardSave('free', { title: 't', body: 'b' }, 'any'), 403)
await throws('졸업생(미부여) 댓글 403', () => api.commentAdd('free:f1', 'x'), 403)
await as('member')
const l0 = await api.boardList('free'); ok('시드 글 3개 + 상단 고정 우선', l0.total === 3 && l0.items[0].id === 'f3' && l0.items[0].pinned)
ok('조회수 증가', (await api.boardGet('free', 'f1')).views === 22)
ok('view:false 는 조회수 증가 없음', (await api.boardGet('free', 'f1', { view: false })).views === 22)
ok('댓글 수 집계 API', typeof (await api.commentCounts('free:')) === 'object')

console.log('— 자유게시판: 글쓰기/검증/필드 주입 차단')
await throws('빈 제목', () => api.boardSave('free', { title: '  ', body: 'b' }, 'any'), 400); await throws('긴 제목', () => api.boardSave('free', { title: 'a'.repeat(121), body: 'b' }, 'any'), 400)
await throws('빈 본문', () => api.boardSave('free', { title: 't', body: '  ' }, 'any'), 400); await throws('긴 본문', () => api.boardSave('free', { title: 't', body: 'a'.repeat(20001) }, 'any'), 400)
await api.boardSave('free', { title: '주입 시도', body: '본문', pinned: true, important: true, status: 'pending', authorId: 'u1', author: '운영진', views: 999, gen: 1, id: undefined, createdAt: '2000-01-01' }, 'any')
let mine = (await api.boardList('free', { q: '주입 시도' })).items[0]
ok('작성자/조회수/시각은 서버가 정함', mine.authorId === 'u2' && mine.author === '김명지' && mine.views === 0 && !mine.createdAt.startsWith('2000') && mine.status === undefined)
ok('일반 부원의 고정/중요 표시는 무시', !mine.pinned && !mine.important)
await as('admin'); await api.boardSave('free', { title: '운영진 공지글', body: '본문', pinned: true }, 'any'); ok('운영진은 상단 고정 가능', (await api.boardList('free', { q: '운영진 공지글' })).items[0].pinned === true)

console.log('— 자유게시판: 수정/삭제/댓글')
await as('member'); const pid = mine.id
await api.boardSave('free', { id: pid, title: '수정된 제목', body: '수정된 본문' }, 'any'); ok('작성자는 수정 가능', (await api.boardGet('free', pid, { view: false })).title === '수정된 제목')
await as('member2'); await throws('남의 글 수정 불가', () => api.boardSave('free', { id: pid, title: 'hack', body: 'x' }, 'any'), 403); await throws('남의 글 삭제 불가', () => api.boardDelete('free', pid), 403)
await api.commentAdd(`free:${pid}`, '댓글입니다'); ok('부원 댓글', (await api.commentList(`free:${pid}`)).length === 1)
await as('admin'); await api.boardSave('free', { id: pid, title: '운영진이 수정', body: 'x' }, 'any'); ok('운영진은 남의 글도 수정', (await api.boardGet('free', pid, { view: false })).title === '운영진이 수정')
await as('member'); await api.boardDelete('free', pid); ok('작성자 삭제', !(await api.boardList('free')).items.some((x) => x.id === pid))
await as('admin'); ok('글 삭제 시 댓글도 정리', (await api.commentList(`free:${pid}`)).length === 0)
await as('member'); await throws('없는 글 삭제 404', () => api.boardDelete('free', 'nope'), 404)
await api.boardSave('free', { title: '운영진 삭제용', body: 'b' }, 'any'); const tid = (await api.boardList('free', { q: '운영진 삭제용' })).items[0].id
await as('admin'); await api.boardDelete('free', tid); ok('운영진은 모든 글 삭제', true)
await as('member'); await throws('공지 작성은 여전히 운영진만', () => api.boardSave('notice', { title: 't', body: 'b' }, 'admin'), 403)
await throws('공지 삭제는 부원 불가', () => api.boardDelete('notice', 'p1'), 403)

console.log('— 게시판 이름 허용 목록 (저장소 키 주입 차단)')
for (const bd of ['users', 'comments', '__proto__', 'projects']) { await throws(`목록 ${bd}`, () => api.boardList(bd), 404); await throws(`저장 ${bd}`, () => api.boardSave(bd, { title: 't', body: 'b' }, 'any'), 404); await throws(`삭제 ${bd}`, () => api.boardDelete(bd, 'x'), 404) }

console.log('— 졸업생에게 자유게시판 권한 부여')
await as('admin'); await api.setGrants('u3', ['alumniWrite', 'free'])
await as('alumni'); ok('부여 후 열람', (await api.boardList('free')).total > 0); await api.boardSave('free', { title: '졸업생 글', body: '안녕' }, 'any'); ok('부여 후 작성', (await api.boardList('free', { q: '졸업생 글' })).total === 1)
await api.commentAdd('free:f1', '졸업생 댓글'); await throws('다른 영역(공지)은 여전히 차단', () => api.boardList('notice'), 403)

// =================== 모집 공고 / 입부 신청 / 위키 ===================
console.log('— 모집 공고(기수별)')
await api.logout()
const info = await api.recruitInfo(); const R = info.rounds.find((r) => r.status === 'open')
ok('공개 조회(비로그인) + 현재 기수 공고', info.rounds.length >= 1 && R && R.gen === G.recruitGen(new Date()).num && R.instant !== false)
await as('admin')
await throws('일반 운영진은 공고 생성 불가', () => api.recruitRoundSave({ gen: 6, title: '6기 모집', start: ds(0), end: ds(7) }), 403); await throws('일반 운영진은 공고 삭제 불가', () => api.recruitRoundDelete(R.id), 403)
ok('운영진은 공고 목록(건수 포함) 조회', (await api.recruitRoundList()).length >= 1)
await as('member'); await throws('부원은 공고 목록 불가', () => api.recruitRoundList(), 403); await throws('부원은 공고 생성 불가', () => api.recruitRoundSave({ gen: 6, title: '6기 모집', start: ds(0), end: ds(7) }), 403)
await as('vice')
const okRound = { gen: 6, title: '6기 신입부원 모집', desc: '## 환영합니다\n\n**6기**를 모집합니다.', start: ds(1), end: ds(10), instant: true }
await throws('기수 형식(4.3)', () => api.recruitRoundSave({ ...okRound, gen: 4.3 }), 400); await throws('기수 범위(0)', () => api.recruitRoundSave({ ...okRound, gen: 0 }), 400); await throws('기수 범위(100)', () => api.recruitRoundSave({ ...okRound, gen: 100 }), 400)
await throws('제목 짧음', () => api.recruitRoundSave({ ...okRound, title: 'a' }), 400); await throws('날짜 누락', () => api.recruitRoundSave({ ...okRound, start: '' }), 400); await throws('날짜 형식', () => api.recruitRoundSave({ ...okRound, end: '2026-13-99x' }), 400)
await throws('종료일이 시작일보다 빠름', () => api.recruitRoundSave({ ...okRound, start: ds(5), end: ds(1) }), 400); await throws('입부 문구 5000자 초과', () => api.recruitRoundSave({ ...okRound, desc: 'a'.repeat(5001) }), 400)
const r6 = await api.recruitRoundSave(okRound); ok('부회장: 6기 공고 생성(모집 예정)', r6.gen === 6 && r6.status === 'upcoming' && r6.desc.includes('환영'))
let tree = await api.wikiTree(); ok('공고 저장 시 위키에 6기 항목 자동 생성(학기 표기 포함)', tree.generations.some((g) => g.id === '6th' && g.label === '6기' && g.term === G.genTerm(6)))
await as('president'); const r45 = await api.recruitRoundSave({ gen: 4.5, title: '4.5기 방학 모집(심사)', desc: '심사 후 가입', start: ds(-1), end: ds(7), instant: false }); ok('회장: 4.5기(심사 후 가입) 공고', r45.status === 'open' && r45.instant === false)
await as('founder'); const rr = await api.recruitRoundSave({ ...r6, desc: '수정된 문구', closed: false }); ok('창립자: 공고 수정', rr.desc === '수정된 문구')
await api.recruitRoundSave({ ...rr, closed: true }); ok('마감 처리', (await api.recruitInfo()).rounds.find((r) => r.id === r6.id).status === 'closed')
await throws('없는 공고 수정 404', () => api.recruitRoundSave({ ...okRound, id: 'nope' }), 404)
ok('공고는 기수 내림차순 정렬', (await api.recruitInfo()).rounds.map((r) => r.gen).join() === [...(await api.recruitInfo()).rounds.map((r) => r.gen)].sort((a, b) => b - a).join())

console.log('— 입부 신청: 즉시 가입 → 계정 + 위키 자동 생성')
await api.logout()
const W = { intro: '웹 해킹과 CTF를 해 보고 싶습니다. <b>잘 부탁드립니다</b>', mbti: 'istp', interests: '웹\n포렌식', region: '수원', likes: '커피\n## 가짜 제목\n고양이', hobby: '독서', github: 'https://github.com/octo-cat' }
const A = { roundId: R.id, name: '위키신입', studentNo: '60260001', dept: '컴퓨터공학과', phone: '010-0000-0001', motive: '열심히 하겠습니다', username: 'wikinew1', password: 'abcd1234', consent: true, wikiConsent: true, wiki: W }
await throws('마감된 공고', () => api.recruitApply({ ...A, roundId: r6.id }), 400); await throws('없는 공고', () => api.recruitApply({ ...A, roundId: 'nope' }), 400)
await throws('이름 특수문자', () => api.recruitApply({ ...A, name: 'a/b' }), 400); await throws('이름 < >', () => api.recruitApply({ ...A, name: '<b>x</b>' }), 400)
await throws('학과 누락', () => api.recruitApply({ ...A, dept: '' }), 400); await throws('연락처 누락', () => api.recruitApply({ ...A, phone: '' }), 400); await throws('지원동기 501자', () => api.recruitApply({ ...A, motive: 'a'.repeat(501) }), 400)
await throws('위키 개요 누락', () => api.recruitApply({ ...A, wiki: { ...W, intro: '' } }), 400); await throws('위키 개요 301자', () => api.recruitApply({ ...A, wiki: { ...W, intro: 'a'.repeat(301) } }), 400)
await throws('MBTI 형식', () => api.recruitApply({ ...A, wiki: { ...W, mbti: 'XXXX' } }), 400); await throws('GitHub 외부 주소', () => api.recruitApply({ ...A, wiki: { ...W, github: 'https://evil.example/x' } }), 400); await throws('GitHub javascript:', () => api.recruitApply({ ...A, wiki: { ...W, github: 'javascript:alert(1)' } }), 400)
ok('검증 실패 시 아무것도 생성되지 않음', (await (async () => { await as('admin'); return api.applications() })()).filter((a) => a.studentNo === '60260001').length === 0)
await api.logout()
const j = await api.recruitApply(A)
ok('즉시 가입: 계정 활성 + 자동 로그인 + 공고 기수', j.joined && j.user.role === 'member' && j.user.gen === R.gen && j.user.dept === '컴퓨터공학과' && session.get().id === j.user.id)
ok('위키 경로가 해당 기수', j.wikiPath === `members/${G.genId(R.gen)}/위키신입`)
await api.logout()
const page = await api.wikiGet(j.wikiPath); ok('비로그인도 위키 문서 열람(공개)', !!page && page.title === '위키신입')
ok('위키 본문: 개요/기본 정보/전공/MBTI(대문자)/관심분야(줄바꿈 제거)/지역/GitHub/취향/활동 기록', page.body.includes('## 개요') && page.body.includes('전공: 컴퓨터공학과') && page.body.includes('MBTI: ISTP') && page.body.includes('관심분야: 웹 포렌식') && page.body.includes('사는지역: 수원') && page.body.includes('github.com/octo-cat') && page.body.includes('-   커피') && page.body.includes('## 활동 기록') && page.body.includes('MJSEC 입부') && page.body.includes('## 취미'))
ok('취향 줄에 넣은 "## 가짜 제목" 은 제목이 아니라 목록 항목', page.body.includes('-   ## 가짜 제목') && !/^## 가짜 제목/m.test(page.body))
ok('연락처·학번·지원 동기는 위키에 노출되지 않음', !page.body.includes('010-0000-0001') && !page.body.includes('60260001') && !page.body.includes('열심히 하겠습니다') && !page.body.includes('abcd1234'))
tree = await api.wikiTree(); const g5 = tree.generations.find((g) => g.id === G.genId(R.gen)); ok('해당 기수 디렉터리에 즉시 노출', g5.members.some((m) => m.path === j.wikiPath && m.name === '위키신입'))
await throws('같은 학번 재신청', () => api.recruitApply({ ...A, username: 'wikinew9' }), 409); await throws('같은 아이디', () => api.recruitApply({ ...A, studentNo: '60260009' }), 409)
const j2 = await api.recruitApply({ ...A, studentNo: '60267777', username: 'wikinew2' }); ok('동명이인은 학번 뒤 4자리로 구분', j2.wikiPath === `members/${G.genId(R.gen)}/위키신입(7777)`)
await api.logout(); await api.login('wikinew1', 'abcd1234'); ok('신청서의 아이디/비밀번호로 로그인', session.get().role === 'member'); ok('가입 즉시 LMS 이용(신입은 참여 스터디만 → 0건)', (await api.studies()).length === 0)
await api.updateProfile({ dept: '정보보호학과' }); ok('가입한 사람은 /me 에서 프로필 수정', session.get().dept === '정보보호학과')
await api.wikiSave({ path: j.wikiPath, title: '위키신입', body: '## 개요\n\n수정함' }); ok('본인도 위키 문서 편집 가능(부원)', (await api.wikiGet(j.wikiPath)).body.includes('수정함'))

console.log('— 입부 신청: 심사 후 가입(4.5기) → 합격 시 계정 + 위키')
await api.logout()
const D = { ...A, roundId: r45.id, name: '심사대상', studentNo: '60260002', username: 'review1', wiki: { ...W, intro: '심사 후 가입 테스트' } }
const d1 = await api.recruitApply(D); ok('심사 공고: 가입되지 않고 접수만', d1.joined === false && session.get() === null)
await throws('심사 전 로그인 불가(403)', () => api.login('review1', 'abcd1234'), 403); await throws('틀린 비밀번호는 401(상태 비노출)', () => api.login('review1', 'wrong1234'), 401)
ok('심사 전에는 위키에도 없음', !(await api.wikiTree()).generations.some((g) => g.members.some((m) => m.name === '심사대상')))
await as('member'); await throws('부원은 신청 목록 불가', () => api.applications(), 403); await throws('부원은 심사 불가', () => api.setApplication('x', 'pass'), 403)
await as('admin')
const apps = await api.applications(); const ap = apps.find((a) => a.username === 'review1')
ok('운영진: 신청 상세(연락처·지원동기·위키 프로필) 조회, 비밀번호는 없음', ap.status === 'received' && ap.phone && ap.motive && ap.wiki.intro === '심사 후 가입 테스트' && !JSON.stringify(apps).includes('pwHash') && !JSON.stringify(apps).includes('abcd1234'))
ok('사용자 목록·초대 후보에 대기자 없음', !(await api.users()).some((u) => u.username === 'review1'))
await throws('잘못된 처리값', () => api.setApplication(ap.id, 'accept'), 400); await throws('없는 신청', () => api.setApplication('nope', 'pass'), 404); await throws('심사 전 취소 불가', () => api.setApplication(ap.id, 'cancel'), 409)
const pr = await api.setApplication(ap.id, 'pass'); ok('합격 → 계정 활성 + 위키 게시(4.5기)', pr.gen === 4.5 && pr.wikiPath === 'members/4-5th/심사대상')
await throws('이미 처리된 신청', () => api.setApplication(ap.id, 'pass'), 409)
await api.logout(); await api.login('review1', 'abcd1234'); ok('합격 후 로그인 + 4.5기', session.get().gen === 4.5 && session.get().role === 'member')
tree = await api.wikiTree(); ok('4.5기 위키 디렉터리에 노출', tree.generations.find((g) => g.id === '4-5th').members.some((m) => m.name === '심사대상'))
console.log('— 불합격 → 재신청 / 가입 취소')
await api.logout(); const F = { ...D, name: '불합격자', studentNo: '60260003', username: 'review2' }; await api.recruitApply(F)
await as('admin'); const fa = (await api.applications()).find((a) => a.username === 'review2'); await api.setApplication(fa.id, 'fail'); ok('불합격 처리', (await api.applications()).find((a) => a.id === fa.id).status === 'fail')
await api.logout(); await throws('불합격 계정 로그인 불가', () => api.login('review2', 'abcd1234'), 403)
const again = await api.recruitApply(F); ok('불합격 후 같은 정보로 재신청 가능', again.joined === false)
await as('admin'); ok('재신청은 새 신청 1건만(이전 불합격 기록 정리)', (await api.applications()).filter((a) => a.studentNo === '60260003').length === 1)
const ja = (await api.applications()).find((a) => a.username === 'wikinew2')
await api.setApplication(ja.id, 'cancel'); await api.logout()
await throws('가입 취소된 계정 로그인 불가', () => api.login('wikinew2', 'abcd1234'), 403); ok('취소 시 위키 문서도 내려감', (await api.wikiGet(j2.wikiPath)) === null && !(await api.wikiTree()).generations.some((g) => g.members.some((m) => m.path === j2.wikiPath)))
await as('admin'); ok('취소됨 상태', (await api.applications()).find((a) => a.id === ja.id).status === 'cancelled'); await throws('취소 재처리 불가', () => api.setApplication(ja.id, 'cancel'), 409)
await api.logout(); const re = await api.recruitApply({ ...A, studentNo: '60267777', username: 'wikinew2', name: '위키신입' }); ok('취소 후 재신청 가능(위키 경로 재사용)', re.joined && re.wikiPath === `members/${G.genId(R.gen)}/위키신입(7777)`)

console.log('— 공고 삭제/기수 변경 제한')
await as('president')
await throws('신청이 있는 공고 삭제 불가', () => api.recruitRoundDelete(R.id), 409); await throws('신청이 있는 공고의 기수 변경 불가', () => api.recruitRoundSave({ ...R, gen: R.gen + 1 }), 409)
await api.recruitRoundDelete(r6.id); ok('신청 없는 공고 삭제', !(await api.recruitInfo()).rounds.some((r) => r.id === r6.id))

// =================== 위키 기수 관리 ===================
console.log('— 위키 기수·학기 관리 (회장·부회장·창립자)')
await as('admin'); await throws('일반 운영진 불가', () => api.wikiGenSave({ num: 7, label: '7기', term: 'x' }), 403); await throws('일반 운영진 삭제 불가', () => api.wikiGenDelete('6th'), 403)
await as('member'); await throws('부원 불가', () => api.wikiGenSave({ num: 7, label: '7기', term: 'x' }), 403)
await as('vice')
await throws('기수 형식', () => api.wikiGenSave({ num: 4.3, label: 'x', term: '' }), 400); await throws('기수 범위', () => api.wikiGenSave({ num: 0, label: 'x', term: '' }), 400)
const nid = await api.wikiGenSave({ num: 7, label: '7기 🔥', term: '2027년 2학기' }); ok('부회장: 새 기수 생성', nid === '7th')
tree = await api.wikiTree(); const g7 = tree.generations.find((g) => g.id === '7th'); ok('새 기수 반영(라벨·학기)', g7.label === '7기 🔥' && g7.term === '2027년 2학기' && g7.members.length === 0)
ok('기수는 최신 순으로 정렬', tree.generations.map((g) => G.genNum(g.id)).every((n, i, a) => i === 0 || a[i - 1] >= n))
await api.wikiGenSave({ num: 7, label: '7기', term: '' }); ok('학기 비우면 자동 표기', (await api.wikiTree()).generations.find((g) => g.id === '7th').term === G.genTerm(7))
await as('president'); await api.wikiGenSave({ num: 5, label: '5기 (현재)', term: '2026년 2학기 🔥' }); const t5 = (await api.wikiTree()).generations.find((g) => g.id === '5th')
ok('회장: 기존 기수 이름·학기 수정(멤버 유지)', t5.label === '5기 (현재)' && t5.term.includes('🔥') && t5.members.length > 13)
await throws('멤버가 있는 기수 삭제 불가', () => api.wikiGenDelete('5th'), 409); await throws('없는 기수 404', () => api.wikiGenDelete('99th'), 404)
await as('founder'); await api.wikiGenDelete('7th'); ok('창립자: 빈 기수 삭제', !(await api.wikiTree()).generations.some((g) => g.id === '7th'))
await api.recruitRoundSave({ gen: 8, title: '8기 모집', start: ds(30), end: ds(40) }); ok('삭제한 기수도 공고 저장 시 다시 생성', (await api.wikiTree()).generations.some((g) => g.id === '8th'))
await as('member'); ok('위키 열람은 여전히 공개', (await api.wikiTree()).generations.length > 5)

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
