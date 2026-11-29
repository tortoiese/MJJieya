import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/Layout.jsx'
import { Guard } from './auth/AuthContext.jsx'
import { LEGACY_REDIRECTS, LMS_BASE } from './config/nav.js'
import Landing from './pages/Landing.jsx'
import { BOARDS, BoardDetail, BoardEditor, BoardList } from './pages/Boards.jsx'
import Library from './pages/Library.jsx'
import { Assignments, StudyDetail, StudyList } from './pages/Study.jsx'
import { ProjectDetail, ProjectList, ProjectNew, ProjectProgress, ProjectRecruit, ReportDetail } from './pages/Project.jsx'
import { WargameDetail, WargameEdit, WargameList, WargameNew, WargameScoreboard } from './pages/Wargame.jsx'
import { Admin, About, ErrorPage, HallOfFame, HofDetail, AboutEditor, HofEditor, Login, Me, Recruit } from './pages/Misc.jsx'
import { WikiEdit, WikiHome, WikiPage } from './pages/Wiki.jsx'

const g = (access, el, feature) => <Guard access={access} feature={feature}>{el}</Guard>

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        {/* 공개 / 홍보 영역 (루트) */}
        <Route index element={<Landing />} />
        <Route path="about" element={<About />} />
        <Route path="about/edit" element={g('admin', <AboutEditor />)} />
        <Route path="recruit" element={<Recruit />} />
        <Route path="hall-of-fame" element={<HallOfFame />} />
        <Route path="hall-of-fame/new" element={g('admin', <HofEditor />)} />
        <Route path="hall-of-fame/:id/edit" element={g('admin', <HofEditor edit />)} />
        <Route path="hall-of-fame/:id" element={<HofDetail />} />
        {/* 위키(기수별 멤버 디렉터리): 열람 public, 편집(new / edit/*)은 부원·운영진 */}
        <Route path="wiki" element={<WikiHome />} />
        <Route path="wiki/new" element={g('member', <WikiEdit isNew />, 'wikiEdit')} />
        <Route path="wiki/edit/*" element={g('member', <WikiEdit />, 'wikiEdit')} />
        <Route path="wiki/*" element={<WikiPage />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Navigate to="/recruit" replace />} />
        <Route path="me" element={g('user', <Me />)} />
        <Route path="admin" element={g('admin', <Admin />)} />

        {/* LMS 영역: /lms/* — 공지·자료실·스터디·과제·선배의 한마디 */}
        <Route path={LMS_BASE.slice(1)}>
          <Route index element={<Navigate to="notice" replace />} />
          <Route path="notice" element={g('member', <BoardList cfg={BOARDS.notice} />, 'notice')} />
          <Route path="notice/new" element={g('admin', <BoardEditor cfg={BOARDS.notice} />)} />
          <Route path="notice/:id" element={g('member', <BoardDetail cfg={BOARDS.notice} />, 'notice')} />
          <Route path="alumni" element={g('member', <BoardList cfg={BOARDS.alumni} />, 'alumni')} />
          {/* 졸업생은 운영진이 부여한 기능만 접근 가능(작성 화면 = alumniWrite 권한) */}
          <Route path="alumni/new" element={g('alumniWrite', <BoardEditor cfg={BOARDS.alumni} />)} />
          <Route path="alumni/:id" element={g('member', <BoardDetail cfg={BOARDS.alumni} />, 'alumni')} />
          {/* 자유게시판: 부원 누구나 읽기·쓰기·댓글, 수정·삭제는 작성자(운영진은 삭제) */}
          <Route path="free" element={g('member', <BoardList cfg={BOARDS.free} />, 'free')} />
          <Route path="free/new" element={g('member', <BoardEditor cfg={BOARDS.free} />, 'free')} />
          <Route path="free/:id" element={g('member', <BoardDetail cfg={BOARDS.free} />, 'free')} />
          <Route path="free/:id/edit" element={g('member', <BoardEditor cfg={BOARDS.free} edit />, 'free')} />
          <Route path="library" element={g('member', <Library />, 'library')} />
          <Route path="study" element={g('member', <StudyList />, 'study')} />
          <Route path="study/:id" element={g('member', <StudyDetail />, 'study')} />
          <Route path="study/:id/assignments" element={g('member', <Assignments />, 'study')} />
          {/* 프로젝트: 목록 / 모집 / 주차별 진행 현황 / 생성 / 상세 (역할 PM·PL·팀원) */}
          <Route path="project" element={g('member', <ProjectList />, 'project')} />
          <Route path="project/recruit" element={g('member', <ProjectRecruit />, 'project')} />
          <Route path="project/progress" element={g('member', <ProjectProgress />, 'project')} />
          <Route path="project/new" element={g('member', <ProjectNew />, 'project')} />
          <Route path="project/:id" element={g('member', <ProjectDetail />, 'project')} />
          <Route path="project/:id/report/:postId" element={g('member', <ReportDetail />, 'project')} />
          {/* 워게임: 인스턴스 없이 링크 + 플래그 제출. 문제 풀이·업로드(출제)·스코어보드 */}
          <Route path="wargame" element={g('member', <WargameList />, 'wargame')} />
          <Route path="wargame/scoreboard" element={g('member', <WargameScoreboard />, 'wargame')} />
          <Route path="wargame/new" element={g('member', <WargameNew />, 'wargame')} />
          <Route path="wargame/:id/edit" element={g('member', <WargameEdit />, 'wargame')} />
          <Route path="wargame/:id" element={g('member', <WargameDetail />, 'wargame')} />
          {/* 구 경로 호환 (nginx 301 의 클라이언트 폴백) */}
          {Object.entries(LEGACY_REDIRECTS).filter(([k]) => k.startsWith('/lms/')).map(([from, to]) => (
            <Route key={from} path={from.replace('/lms/', '')} element={<Navigate to={to} replace />} />
          ))}
        </Route>

        <Route path="403" element={<ErrorPage code={403} />} />
        <Route path="*" element={<ErrorPage code={404} />} />
      </Route>
    </Routes>
  )
}
