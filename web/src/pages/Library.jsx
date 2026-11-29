import { useState } from 'react'
import { UserLink } from '../components/Profile.jsx'
import { api } from '../lib/api.js'
import { ACCEPT, validateFile } from '../lib/upload.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { Button, Card, EmptyState, Field, Icon, Input, Modal, PageHead, SearchBox, Select, Skeleton, Tag, Textarea, fmtDate, fmtSize, useAsync, useToast } from '../components/ui/index.jsx'

const TAGS = ['웹', '포너블', '리버싱', '암호', '포렌식']

function UploadModal({ onClose, onDone }) {
  const toast = useToast()
  const [f, setF] = useState({ title: '', desc: '', cat: 'study', tags: [] })
  const [file, setFile] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const pick = (e) => {
    const x = e.target.files[0]; if (!x) return
    const bad = validateFile(x)
    if (bad) { setErr(bad); setFile(null); return }
    setErr(''); setFile(x)
  }
  const submit = async () => {
    if (!f.title || !file) { setErr('제목과 파일을 입력하세요'); return }
    setBusy(true)
    await api.libraryAdd({ ...f, kind: file.name.split('.').pop().toLowerCase(), fileName: file.name, size: file.size, public: false })
    toast('자료가 등록되었습니다'); onDone(); onClose()
  }
  return (
    <Modal title="자료 업로드" onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>취소</Button><Button variant="primary" onClick={submit} disabled={busy}>{busy ? '업로드 중…' : '등록'}</Button></>}>
      <Field label="제목"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="설명"><Textarea style={{ minHeight: 90 }} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} /></Field>
      <Field label="분류"><Select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}><option value="seminar">세미나 자료</option><option value="study">학습 자료</option></Select></Field>
      <div><div className="field__label" style={{ marginBottom: 8 }}>태그</div><div className="row row--wrap">{TAGS.map((t) => <Tag key={t} active={f.tags.includes(t)} onClick={() => setF({ ...f, tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t] })}>{t}</Tag>)}</div></div>
      <div className="dropzone">PDF · PPTX · MD · ZIP · 이미지 (최대 20MB)<br /><input type="file" onChange={pick} accept={ACCEPT} aria-label="파일 선택" />{file && <div className="faint" style={{ marginTop: 6 }}>{file.name} · {fmtSize(file.size)}</div>}</div>
      {err && <div className="alert alert--danger" role="alert">{err}</div>}
    </Modal>
  )
}

export default function Library() {
  const { role } = useAuth()
  const toast = useToast()
  const [cat, setCat] = useState('')
  const [tag, setTag] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('new')
  const [sel, setSel] = useState(null)
  const [up, setUp] = useState(false)
  const { loading, data, reload } = useAsync(() => api.libraryList({ cat, tag, q, sort }), [cat, tag, q, sort])
  const canUpload = role === 'member' || role === 'admin'
  return (
    <>
      <PageHead eyebrow="Library" title="자료실" action={canUpload && <Button variant="primary" onClick={() => setUp(true)}><Icon name="plus" size={16} />자료 올리기</Button>}>세미나 발표 자료와 학습 자료를 태그로 찾아보세요.</PageHead>
      <div className="container" style={{ paddingTop: 'var(--s-6)' }}>
        <div className="tabs" role="tablist" style={{ marginBottom: 'var(--s-5)' }}>
          {[['', '전체'], ['seminar', '세미나 자료'], ['study', '학습 자료']].map(([k, l]) => <button key={k} role="tab" aria-selected={cat === k} onClick={() => setCat(k)}>{l}</button>)}
        </div>
        <div className="toolbar">
          <div className="grow"><SearchBox value={q} onChange={setQ} placeholder="제목·설명 검색" /></div>
          <div style={{ width: 150 }}><Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="정렬"><option value="new">최신순</option><option value="hot">인기순</option></Select></div>
        </div>
        <div className="row row--wrap" style={{ marginBottom: 'var(--s-5)' }}>
          <Tag active={!tag} onClick={() => setTag('')}>전체</Tag>{TAGS.map((t) => <Tag key={t} active={tag === t} onClick={() => setTag(tag === t ? '' : t)}>{t}</Tag>)}
        </div>
        {loading ? <div className="grid grid--3"><Skeleton h={200} /><Skeleton h={200} /><Skeleton h={200} /></div>
          : !data.length ? <EmptyState icon="book" title="조건에 맞는 자료가 없습니다">필터를 바꾸거나 첫 자료를 올려 보세요.</EmptyState>
          : <div className="grid grid--3">{data.map((r) => (
            <Card key={r.id} className="card--link"><button className="lib-card" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => { setSel(r); api.libraryView(r.id) }}>
              <div className="lib-card__top"><span className="filekind">{r.kind}</span><div className="row">{r.public && <Tag tone="success">공개</Tag>}<Tag tone="accent">{r.cat === 'seminar' ? '세미나' : '학습'}</Tag></div></div>
              <h3>{r.title}</h3><p className="d">{r.desc}</p>
              <div className="row row--wrap">{r.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>
              <div className="meta"><span>{r.author} · {r.gen}기</span><span>{fmtDate(r.createdAt)}</span><span>조회 {r.views}</span></div>
            </button></Card>))}</div>}
      </div>
      {sel && (
        <Modal wide title={sel.title} onClose={() => setSel(null)} footer={<Button variant="primary" onClick={() => toast('로컬 mock: 실제 서버에서는 권한 검사 후 스트리밍 다운로드됩니다')}><Icon name="download" size={16} />다운로드 · {fmtSize(sel.size)}</Button>}>
          <div className="row row--wrap"><Tag tone="accent">{sel.cat === 'seminar' ? '세미나 자료' : '학습 자료'}</Tag>{sel.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>
          <p className="muted">{sel.desc}</p>
          {sel.kind === 'pdf'
            ? <div className="dropzone" style={{ minHeight: 220, display: 'grid', placeItems: 'center' }}><div><Icon name="file" size={32} /><div style={{ marginTop: 8 }}>PDF 인라인 미리보기 영역</div><div className="faint">{sel.fileName}</div></div></div>
            : <div className="faint mono">{sel.fileName} · {fmtSize(sel.size)}</div>}
          <div className="faint" style={{ fontSize: 'var(--fs-sm)' }}><UserLink id={sel.authorId} name={sel.author} /> · {sel.gen}기 · {fmtDate(sel.createdAt)}</div>
        </Modal>)}
      {up && <UploadModal onClose={() => setUp(false)} onDone={reload} />}
    </>
  )
}
