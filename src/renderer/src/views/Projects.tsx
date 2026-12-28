import { useState, type FormEvent } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ENGINES } from '../../../shared/engines'
import { licenseNote } from '../../../shared/github'
import type { Project } from '../../../shared/types'
import { count, date, size } from '../format'
import { useStudio } from '../studio'
import { Dialog, Link } from '../ui'

export function Projects() {
  const { projects, setProjects, projectId, go } = useStudio()
  const [url, setUrl] = useState('')
  const [filter, setFilter] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const add = async (link: string) => {
    setError(null)
    setAdding(link)
    const r = await window.studio.addProject(link)
    setAdding(null)
    if (!r.ok) return setError(r.message)
    setProjects(await window.studio.projects())
    setUrl('')
    setFilter('')
    go('projects', r.value.id)
  }
  const submit = (e: FormEvent) => { e.preventDefault(); if (url.trim()) void add(url) }

  const shown = projects
    .filter((p) => `${p.id} ${p.description} ${p.topics.join(' ')} ${p.notes}`.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => a.id.localeCompare(b.id))
  const current = projects.find((p) => p.id === projectId) ?? shown[0]
  const missing = ENGINES.filter((e) => !projects.some((p) => p.id.toLowerCase() === e.repo.toLowerCase()))

  return (
    <div className="projects">
      <div className="library">
        <h1>Projects</h1>
        <form onSubmit={submit}>
          <label htmlFor="url">GitHub link</label>
          <div className="join">
            <input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/owner/project" spellCheck={false} />
            <button className="primary" disabled={adding !== null || !url.trim()}>{adding === url ? 'Adding' : 'Add'}</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        {projects.length > 5 && <input type="search" aria-label="Search projects" placeholder="Search projects" value={filter} onChange={(e) => setFilter(e.target.value)} />}
        <ul>{shown.map((p) => (
          <li key={p.id}><button className="entry" aria-current={current?.id === p.id ? 'true' : undefined} onClick={() => go('projects', p.id)}>
            <b>{p.id.split('/')[1]}</b><small>{p.id.split('/')[0]}{p.language && `, ${p.language}`}</small>
          </button></li>
        ))}</ul>
        {filter && !shown.length && <p className="empty">No project matches “{filter}”.</p>}
        {missing.length > 0 && !filter && (
          <div className="suggest"><h2>Used by your studio</h2>
            {missing.map((e) => <button key={e.id} disabled={adding !== null} onClick={() => void add(`https://github.com/${e.repo}`)}>{adding?.endsWith(e.repo) ? 'Adding' : 'Add'} {e.name}</button>)}
          </div>
        )}
      </div>
      {current ? <Detail key={current.id} p={current} /> : (
        <div className="blank"><h2>No projects yet</h2><p>Paste a GitHub link to see what a project does, what its license allows and how active it is. Nothing is downloaded or run.</p></div>
      )}
    </div>
  )
}

function Detail({ p }: { p: Project }) {
  const { setProjects, go } = useStudio()
  const [notes, setNotes] = useState(p.notes)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const lic = licenseNote(p.licenseId)

  const refresh = async () => {
    setBusy(true)
    const r = await window.studio.refreshProject(p.id)
    setBusy(false)
    setError(r.ok ? null : r.message)
    if (r.ok) { setProjects(await window.studio.projects()); go('projects', r.value.id) }
  }
  const saveNotes = async () => {
    if (notes === p.notes) return
    await window.studio.setNotes(p.id, notes)
    setProjects(await window.studio.projects())
  }

  return (
    <article className="detail">
      <header className="lead">
        <div><h1>{p.id}</h1><p>{p.description || 'No description on GitHub.'}</p></div>
        <div className="actions">
          <button onClick={() => void refresh()} disabled={busy}>{busy ? 'Refreshing' : 'Refresh'}</button>
          <button onClick={() => setRemoving(true)}>Remove</button>
          <button className="primary" onClick={() => void window.studio.openExternal(p.url)}>Open on GitHub</button>
        </div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="split">
        <div className="readme">
          {p.readme ? (
            <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={['img']}
              components={{ a: ({ href, children }) => (href && /^https?:/.test(href) ? <Link href={href}>{children}</Link> : <span>{children}</span>) }}>
              {p.readme}
            </Markdown>
          ) : <p className="empty">This project has no README on GitHub.</p>}
        </div>
        <aside>
          <section className={`license ${lic.tone}`}><h2>{p.licenseId ?? 'Unknown license'}</h2><b>{lic.title}</b><p>{lic.text}</p></section>
          <dl className="facts">
            <div><dt>Stars</dt><dd>{count(p.stars)}</dd></div>
            <div><dt>Main language</dt><dd>{p.language ?? 'Unknown'}</dd></div>
            <div><dt>Last update</dt><dd>{p.pushedAt ? date(p.pushedAt) : 'Unknown'}</dd></div>
            <div><dt>Size with history</dt><dd>{size(p.sizeKb / 1024)}</dd></div>
            {p.archived && <div><dt>Status</dt><dd>Archived, no longer developed</dd></div>}
            {p.homepage && <div><dt>Website</dt><dd><Link href={p.homepage}>{new URL(p.homepage).hostname}</Link></dd></div>}
            <div><dt>In this studio</dt><dd>{p.engine ? <button className="text" onClick={() => go(p.engine!)}>Open its section</button> : 'Information only'}</dd></div>
            <div><dt>Checked</dt><dd>{date(p.refreshedAt)}</dd></div>
          </dl>
          <label htmlFor="notes">Your notes</label>
          <textarea id="notes" rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => void saveNotes()} placeholder="What you want to use it for" />
        </aside>
      </div>
      {removing && (
        <Dialog title={`Remove ${p.id}?`} close={() => setRemoving(false)}
          actions={<><button onClick={() => setRemoving(false)}>Cancel</button>
            <button className="danger" onClick={async () => setProjects(await window.studio.removeProject(p.id))}>Remove</button></>}>
          <p>This removes it from your library{p.notes && ', along with your notes'}. Installed programs are not changed.</p>
        </Dialog>
      )}
    </article>
  )
}
