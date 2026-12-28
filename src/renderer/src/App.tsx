import { Box, FolderGit2, Home as HomeIcon, Image, Library, MessageSquare, Settings as Cog, type LucideIcon } from 'lucide-react'
import { ENGINES, engineInfo } from '../../shared/engines'
import { gb } from './format'
import { statusOf, StudioProvider, useStudio, type View } from './studio'
import { Home } from './views/Home'
import { Projects } from './views/Projects'
import { Section } from './views/Section'
import { SettingsView } from './views/Settings'

export const ICONS: Record<View, LucideIcon> = {
  home: HomeIcon, jan: MessageSquare, anythingllm: Library, invokeai: Image, blender: Box, projects: FolderGit2, settings: Cog
}

export function App() {
  return <StudioProvider><Shell /></StudioProvider>
}

function Shell() {
  const { view } = useStudio()
  return (
    <div className="shell">
      <div className="titlebar"><strong>Snowman Studio</strong></div>
      <Nav />
      <main key={view}>
        {view === 'home' ? <Home /> : view === 'projects' ? <Projects /> : view === 'settings' ? <SettingsView /> : <Section id={view} />}
      </main>
      <StatusBar />
    </div>
  )
}

function Nav() {
  const { view, go, snapshot, projects } = useStudio()
  const item = (id: View, label: string, extra?: React.ReactNode) => {
    const Icon = ICONS[id]
    return (
      <button key={id} className="nav" aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}>
        <Icon size={17} strokeWidth={1.7} /><span>{label}</span>{extra}
      </button>
    )
  }
  return (
    <nav>
      {item('home', 'Home')}
      <hr />
      {ENGINES.map((e) => {
        const { state } = statusOf(snapshot, e.id)
        return item(e.id, e.section, (state === 'running' || state === 'external') && <i className="dot" title={`${e.name} is running`} />)
      })}
      <hr />
      {item('projects', 'Projects', projects.length > 0 && <small>{projects.length}</small>)}
      <div className="spring" />
      {item('settings', 'Settings')}
    </nav>
  )
}

function StatusBar() {
  const { snapshot, settings } = useStudio()
  const m = snapshot.memory[snapshot.memory.length - 1]
  const pct = (m.usedMb / m.totalMb) * 100
  const on = snapshot.engines.filter((e) => e.state === 'running' || e.state === 'external')
  const heavy = on.find((e) => engineInfo(e.id).heavy)
  return (
    <footer>
      <span className="mem">Memory<b className={pct > 85 ? 'bar high' : 'bar'}><i style={{ width: `${pct}%` }} /></b>{gb(m.usedMb)} of {gb(m.totalMb)}</span>
      <span>{on.length ? `Running: ${on.map((e) => engineInfo(e.id).name).join(', ')}` : 'No programs running'}</span>
      <span className="end">{settings.oneHeavyTask ? `Heavy task: ${heavy ? engineInfo(heavy.id).name : 'free'}` : 'Heavy task limit is off'}</span>
    </footer>
  )
}
