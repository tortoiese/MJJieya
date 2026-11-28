# 현황 분석 (Phase 0, 로컬 클론 기준)

클론 위치: `_legacy/front` (MJSEC_LMS_FRONT_LMS main), `_legacy/back` (MJSEC_LMS_BACK **dev** 브랜치)

| 항목 | LMS Front | LMS Back |
|---|---|---|
| 스택 | React 19, Vite 7, react-router 7 (JS/JSX) | Spring Boot 3.3, Java 17, Gradle |
| 인증 | JWT (`jjwt`), Authorization 헤더 + credentials 포함 | Spring Security, CustomLoginFilter/JwtFilter, Redis |
| DB | - | MySQL (JPA `ddl-auto: update`), Redis |
| API | `/api/v1` — auth, user, group, mentor, admin, announcements, assignment/submission | 동일 |
| 라우팅 | `/lms/` base 로 배포, nginx 프록시(`local-proxy.conf`) | - |
| 스타일 | 페이지별 CSS | - |

## 확인된 사항
- 백엔드 **main 브랜치는 빈 스켈레톤**이며 실제 코드는 `dev` 등 기능 브랜치에 있다. 통합 시 기준 브랜치 확정이 필요하다.
- 도메인: admin, announcement, assignment, attendance, auth, studygroup, media, notification(이메일·위키 연동) 등.
- 로컬 환경: Java 8만 설치됨(백엔드는 17 필요), Docker 데몬 미확인 → 백엔드 로컬 실행은 JDK17 + MySQL + Redis 준비 후.
- 홍보 페이지·위키 레포는 `MJSEC-MJU` 조직 목록에서 식별되지 않음 → **사용자 확인 필요**.

## 이번 로컬 빌드 (`web/`)
- 기존 스택(React+Vite) 유지, 신규 셸 앱. API는 `src/lib/api.js` 의 **localStorage mock** (시그니처를 실제 `/api/v1` 호출로 교체 예정).
- 라우팅: 홍보/공개는 루트, **공지·자료실·스터디·과제·선배의 한마디는 `/lms/*`** (`src/config/nav.js` 의 `LMS_BASE`).
- 디자인 토큰: `src/styles/tokens.css` 한 곳. 다크 기본 + 라이트 테마.

## 실행
```
cd web && npm install && npm run dev   # http://127.0.0.1:5173
```
데모 계정: admin/admin1234, member/member1234, alumni/alumni1234 (mock 전용)

## 미확정 / 질문
프롬프트 §7의 6개 질문(보안뉴스 소스, 위키 방식, 자료실 업로드 권한, 졸업생 인증, 입부·명예의전당 범위, 스토리지)은 그대로 유효.

## 위키 이전 (wiki.mjsec.kr → `/wiki`)
- 원본: Wiki.js. 구성은 **대문(기수별 멤버 칩 목록, 5기→1기)** + **개인 프로필 126페이지**(`members/<기수>/<이름>`).
- 프로필 공통 템플릿: 개요 / 기본 정보(이름·전공·역할·MBTI·관심분야·사는지역) / 좋아하는 것·취향 / 활동 기록 / 수상 기록 / 취미 / 논란 / 여담. 일부는 태그·GitHub/Discord/Instagram 아이콘·이미지·영상 포함.
- 이전 방식: 게스트에게 공개된 GraphQL 페이지 목록 + 렌더링 HTML 을 수집 → Markdown(+raw HTML)로 변환 → `web/src/data/wiki.json`, 이미지·영상 32개(약 33MB)는 `web/public/wiki-assets/`.
- 원본의 대문에서 누락된 `3기 한채원` 은 목록에 추가했고, 대문의 "예시" 섹션과 존재하지 않는 페이지로 향하던 "명예의 전당" 링크(is-invalid-page)는 이전하지 않았다.
- 원본 편집 이력·작성자·태그 메타는 게스트 권한으로 조회할 수 없어 이전하지 못했다(수정일만 보존). 운영 이전 시에는 Wiki.js 관리자 권한으로 export 하는 것이 정확하다.
- 개인정보 주의: 프로필에 전공·학번대, 사는지역, 사진, SNS 계정이 포함된다. 현재 원본과 동일하게 비로그인 공개이며, 공개 범위는 정책 확정이 필요하다.

## 프로젝트 기능 (`/lms/project`)
- 역할 PM / PL / 팀원 (`web/src/config/project.js` 의 PERMS 한 곳에서 정의, UI·mock API 공용). 생성·모집은 부원 누구나, 허가 불필요.
- 모든 부원이 열람하는 **주차별 진행 현황**(프로젝트×주차 매트릭스 + 피드), 참여자만 작성, 모든 부원 댓글.
- 데모 계정: member(김명지), member2(정하늘), member3(오서준) — 같은 프로젝트에서 서로 다른 역할을 확인할 수 있다.
- 실제 백엔드 연동 시 동일한 권한표를 서버에서 강제해야 한다(PM·PL·팀원 판정은 프로젝트 멤버십 테이블 기준).

## 프로젝트 권한 조정 / 주간 보고서 / WARGAME
- 권한: **모집(열기·닫기·설정)·방출·역할 변경·삭제는 PM**, **지원(초대) 수락·거절은 PM+PL**, 보고서 작성·체크는 참여자 전원. 정의는 `web/src/config/project.js` 의 PERMS 한 곳.
- 주간 보고서 = 요약 + 체크리스트(대시보드) + 긴 본문(게시판 상세). 기존 샘플 보고서에는 마이그레이션으로 요약·체크리스트를 채웠다.
- 프로젝트 상세 상단에 팀 멤버와 GitHub 저장소 링크, 진행 중/종료 프로젝트 분리.
- WARGAME: `web/src/config/wargame.js`. 플래그는 `sha256("<문제id>:<플래그>")` 해시로만 저장하며 API 응답에 포함하지 않는다(실서버에서는 솔트·느린 해시·서버측 rate limit 필요).
- **데모 플래그(개발 확인용, 프로덕션에 사용 금지)**: wg1 `MJSEC{welcome_to_mjsec_wargame}` · wg2 `MJSEC{c00kies_are_n0t_s3cure}` · wg3 `MJSEC{small_e_is_bad_e}` · wg4 `MJSEC{x0r_k3y_1337}` · wg5 `MJSEC{r3t2win_succ3ss}` · wg6 `MJSEC{lsb_st3g0_f0und}`

## 스터디 멘토/멘티 · 입부 신청 숨김 · 명예의 전당 상세 · 외부 링크
- 스터디 권한: `web/src/config/study.js`. 멘토·운영진 = 멘티 초대 / 신청 수락 / 방출. 초대는 초대받은 부원이 수락해야 멤버가 된다. 졸업생은 LMS 접근이 불가능해 데모 시드의 s2 멘토를 현역 부원(정하늘)로 조정했다.
- 입부 신청: `nav.js` 의 `guestOnly` 플래그 하나로 내비·드롭다운·모바일 메뉴·푸터를 제어하고, 랜딩/소개의 신청 버튼도 로그인하면 숨긴다. `/recruit` 경로 자체는 유지.
- 명예의 전당: `/hall-of-fame/:id` 상세(샘플 데이터).
- 외부 링크 설정: `web/src/config/site.js` (GitHub, Instagram). Discord 초대 링크는 공개된 곳에 없어 비워 두었고, 값을 채우면 푸터에 자동으로 나타난다.

## 회원가입 · 회원 등급 · 프로필 사진 · 졸업생 권한
- 회원가입 `/signup` → `api.signup`. 항상 role=member, `joinedAt=now`, 기수는 학년도 기준(`genOf`). 비밀번호는 `sha256(아이디:비밀번호)` 해시로 저장(데모 시드 계정만 평문 — mock 전용).
- 등급(신입부원/준회원/정회원)은 `config/grade.js` 에서 `joinedAt` 으로 매번 계산한다. 데모 시드: 김명지=정회원, 정하늘=준회원, 오서준=신입부원.
- 졸업생: 가입 불가. 운영진이 `/admin` 에서 기존 계정을 졸업생으로 전환(`setRole`)하고 `setGrants` 로 기능을 개별 부여. 권한 판정은 `canAccess(access, role, grants, feature)` 하나로 통일하고 라우트 가드·메뉴·mock API(`gate`)가 같은 함수를 쓴다. `me()` 는 세션 스냅샷 대신 저장소 최신값을 읽는다.
- 프로필 사진: `lib/upload.js resizeProfilePhoto` (256px JPEG) → `api.updateProfile`, 표시는 `Avatar` 컴포넌트(사진 없으면 이름 첫 글자).
- 부수 수정: 게시글 수정 시 작성자/운영진 검사 추가(기존에는 id 만 알면 수정 가능했음).

## 가입 승인제 · 프로필 편집
- `api.signup` 은 `role: 'pending'` 으로만 저장한다(자동 로그인 없음). `role` 이 member/alumni/admin 이 아니므로 모든 권한 판정·목록(`users()`, 초대 후보, 멘토 후보)에서 자연히 제외된다.
- 운영진: `/admin → 가입 승인` (`pendingSignups`, `signupDecide`). 승인 시 `role=member`, `joinedAt=now`, `gen=genOf()`. 거절은 `role='rejected'`(로그인 불가, 같은 정보로 재신청 가능).
- 로그인: 비밀번호가 맞을 때만 pending/rejected 안내(403)를 낸다 — 틀리면 401.
- 프로필 편집: `updateProfile`(photo/dept/bio/github, 부분 수정), `changePassword`(현재 비밀번호 확인, 시드 평문 계정은 변경 시 해시로 전환). 이름 변경은 비대상.

## 회장 · 부회장
- 직위는 `user.post`('president'|'vice') 로 표현하고 `role` 은 모두 `admin` 으로 유지한다 → 기존의 모든 운영진 게이트(`gate('admin')` 등)를 그대로 통과한다. 추가 제한만 `isTop`/`isLeader`(config/grade.js) 로 건다.
- `setRole`: 운영진 권한 부여·회수는 `isLeader`, 부회장 변경은 `isTop`, 회장은 변경 불가(`transferPresidency` 로만). `appointVice(id|null)`, `transferPresidency(id, {term, formerRole})` 는 회장 전용.
- 위임 시: 새 회장 `role=admin, post=president, presidentTerm=N`, 이전 회장은 `post` 제거 + `formerRole`(member/alumni) + `terms` 에 `{post:'president', term}` 이력 유지 → `honorTags()` 가 프로필에 'N기 회장' 표시.
- 데모 시드: `president`(한회장, 10기), `vice`(윤부회장). 기존 `admin` 은 일반 운영진.
