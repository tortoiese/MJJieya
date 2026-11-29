import { createContext, useCallback, useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { gradeOf, honorTags, postLabel, semesterIndex, semesterLabel } from '../config/grade.js'
import { Avatar, Button, Modal, Skeleton, Tag, useAsync } from './ui/index.jsx'

// 사람 프로필 모달: 이름·아바타·이름이 보이는 어디에서든 눌러서 소개글/간단한 정보를 보고 위키 프로필로 이동할 수 있다.
const Ctx = createContext(() => {})
export const useProfile = () => useContext(Ctx)

export function ProfileProvider({ children }) {
  const [id, setId] = useState(null)
  const open = useCallback((x) => { if (x) setId(x) }, [])
  return <Ctx.Provider value={open}>{children}{id && <ProfileModal id={id} onClose={() => setId(null)} />}</Ctx.Provider>
}

function ProfileModal({ id, onClose }) {
  const { user } = useAuth()
  const { loading, data: p, error } = useAsync(() => api.profileGet(id), [id])
  const isMe = user?.id === id
  const g = p && gradeOf(p)
  const gh = p?.github && p.github.startsWith('https://github.com/') ? p.github : ''
  return (
    <Modal title="프로필" onClose={onClose} footer={<>
      {p?.wikiPath && <Button variant="primary" to={`/wiki/${p.wikiPath}`} onClick={onClose}>위키 프로필 보기</Button>}
      {isMe && !p?.wikiPath && <Button variant="primary" to="/wiki/new" onClick={onClose}>내 위키 프로필 만들기</Button>}
      {isMe && <Button variant="outline" to="/me" onClick={onClose}>내 정보 수정</Button>}
      <Button variant="ghost" onClick={onClose}>닫기</Button>
    </>}>
      {loading ? <Skeleton h={140} /> : error || !p ? <p className="muted">{error?.message || '사용자를 찾을 수 없습니다.'}</p> : (
        <div className="prof">
          <div className="prof__head">
            <Avatar userId={p.id} name={p.name} photo={p.photo} size={72} />
            <div style={{ minWidth: 0 }}>
              <h3 className="prof__name">{p.name}{isMe && <span className="faint"> (나)</span>}</h3>
              <div className="row row--wrap" style={{ gap: 'var(--s-2)', marginTop: 6 }}>
                <Tag tone={g?.tone || undefined}>{postLabel(p)}</Tag>{honorTags(p).map((h) => <Tag key={h} tone="accent">{h}</Tag>)}<Tag>{p.gen}기</Tag>
              </div>
            </div>
          </div>
          {p.bio && <p className="prof__bio">“{p.bio}”</p>}
          <dl className="dl">
            {p.dept && <><dt>학과</dt><dd>{p.dept}</dd></>}
            {p.joinedAt && <><dt>가입 학기</dt><dd>{semesterLabel(semesterIndex(p.joinedAt))}</dd></>}
            {gh && <><dt>GitHub</dt><dd><a href={gh} target="_blank" rel="noopener noreferrer">{gh.replace('https://github.com/', '')}</a></dd></>}
            {p.links?.map((l) => <><dt>{l.label}</dt><dd><a href={l.url} target="_blank" rel="noopener noreferrer">{l.url.replace(/^https?:\/\//, '').slice(0, 40)}</a></dd></>)}
          </dl>
          {p.activity && (p.activity.studies.length > 0 || p.activity.projects.length > 0) && <>
            <h4 className="prof__sec">활동</h4>
            <ul className="actlist">{p.activity.studies.map((s) => <li key={s.id}><Link to={`/lms/study/${s.id}`} onClick={onClose}>{s.title}</Link><Tag>스터디</Tag></li>)}{p.activity.projects.map((x) => <li key={x.id}><Link to={`/lms/project/${x.id}`} onClick={onClose}>{x.title}</Link><Tag>프로젝트</Tag></li>)}</ul>
          </>}
          <h4 className="prof__sec">소개</h4>
          {p.intro ? <p className="prof__intro">{p.intro}{p.wikiPath && <> … <span className="faint">전체는 위키에서</span></>}</p>
            : <p className="faint" style={{ margin: 0 }}>{p.wikiPath ? '위키 프로필에서 자세한 소개를 볼 수 있어요.' : '아직 위키 프로필이 없어요.'}</p>}
        </div>
      )}
    </Modal>
  )
}

// 이름 → 누르면 프로필 모달. id 가 없거나(익명 등) 로그인 전이면 그냥 글자로 보인다.
export function UserLink({ id, name, className = '' }) {
  const open = useProfile(); const { user } = useAuth()
  if (!id || !user) return <>{name}</>
  return <button type="button" className={`userlink ${className}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(id) }} title={`${name} 프로필 보기`}>{name}</button>
}

// 아바타 → 누르면 프로필 모달
export function UserAvatar({ id, name, size, title }) {
  const open = useProfile(); const { user } = useAuth()
  if (!id || !user) return <Avatar userId={id} name={name} size={size} title={title} />
  return <button type="button" className="avatar-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(id) }} aria-label={`${name} 프로필 보기`}><Avatar userId={id} name={name} size={size} title={title} /></button>
}
