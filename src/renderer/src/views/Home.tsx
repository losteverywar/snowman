import { ENGINES } from '../../../shared/engines'
import { ICONS } from '../App'
import { gb, size, time } from '../format'
import { statusOf, useStudio } from '../studio'
import { MemoryChart, Panel, State } from '../ui'
import { EngineButton } from './EngineButtons'

const STAGES = [
  ['Foundation', 'Programs, memory, projects and settings'],
  ['Chat', 'Talk to local and cloud models'],
  ['Knowledge', 'Ask questions about your documents'],
  ['Image Studio', 'Create images from a description'],
  ['3D Studio', 'Build and render scenes from a description'],
  ['Workflows', 'Pass results from one section to the next']
]

export function Home() {
  const { snapshot, system, projects, go } = useStudio()
  const m = snapshot.memory[snapshot.memory.length - 1]
  const recent = [...projects].sort((a, b) => b.addedAt - a.addedAt).slice(0, 5)
  return (
    <div className="home">
      <h1 className="sr">Home</h1>
      <dl className="machine">
        <div><dt>Processor</dt><dd>{system?.cpu ?? 'Reading'}</dd><dd className="sub">{system && `${system.cores} threads`}</dd></div>
        <div><dt>Graphics</dt><dd>{!system ? 'Reading' : system.gpus.map((g) => g.name).join(', ') || 'Not detected'}</dd>
          <dd className="sub">{system?.gpus.filter((g) => g.vramMb).map((g) => `${gb(g.vramMb!)} graphics memory`).join(', ')}</dd></div>
        <div><dt>Free memory</dt><dd>{gb(m.totalMb - m.usedMb)}</dd><dd className="sub">of {gb(m.totalMb)}</dd></div>
        <div><dt>System</dt><dd>{system?.os ?? 'Reading'}</dd></div>
      </dl>

      <Panel title="Programs" className="programs">
        <table>
          <thead><tr><th>Program</th><th>Used for</th><th>Status</th><th className="num">Memory</th><th /></tr></thead>
          <tbody>
            {ENGINES.map((e) => {
              const s = statusOf(snapshot, e.id)
              const Icon = ICONS[e.id]
              return (
                <tr key={e.id}>
                  <td><button className="plain" onClick={() => go(e.id)}><Icon size={16} strokeWidth={1.7} />{e.name}</button></td>
                  <td className="dim">{e.role}</td>
                  <td><State status={s} /></td>
                  <td className="num">{s.memoryMb ? size(s.memoryMb) : '–'}</td>
                  <td className="act"><EngineButton id={e.id} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Panel>

      <Panel title="Memory in use" aside={<b>{gb(m.usedMb)}</b>} className="memory"><MemoryChart samples={snapshot.memory} /></Panel>

      <Panel title="Recent projects" aside={<button className="text" onClick={() => go('projects')}>All projects</button>}>
        {recent.length ? (
          <ul className="rows">{recent.map((p) => (
            <li key={p.id}><button className="plain" onClick={() => go('projects', p.id)}>{p.id}</button><span className="dim">{p.language}</span></li>
          ))}</ul>
        ) : <p className="empty">Paste a GitHub link in Projects to read about it and keep it here.</p>}
      </Panel>

      <Panel title="Activity">
        {snapshot.activity.length ? (
          <ul className="rows log">{snapshot.activity.slice(0, 12).map((a, i) => (
            <li key={`${a.at}-${i}`} className={a.kind}><time>{time(a.at)}</time><span>{a.text}</span></li>
          ))}</ul>
        ) : <p className="empty">Programs you start and projects you add show up here.</p>}
      </Panel>

      <Panel title="Build progress" aside="Stage 1 of 6">
        <ol className="stages">{STAGES.map(([name, text], i) => (
          <li key={name} className={i === 0 ? 'done' : ''}><b>{i + 1}</b><span>{name}<small>{text}</small></span></li>
        ))}</ol>
      </Panel>
    </div>
  )
}
