import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { engineInfo } from '../../shared/engines'
import type { EngineId, EngineStatus, Project, Settings, Snapshot, StartResult, SystemInfo } from '../../shared/types'
import { Dialog } from './ui'

export type View = 'home' | EngineId | 'projects' | 'settings'

interface Studio {
  snapshot: Snapshot
  system: SystemInfo | null
  settings: Settings
  setSettings(s: Settings): void
  projects: Project[]
  setProjects(p: Project[]): void
  view: View
  go(v: View, project?: string): void
  projectId: string | null
  busy: Partial<Record<EngineId, 'starting' | 'stopping'>>
  start(id: EngineId): void
  stop(id: EngineId): void
  pick(id: EngineId): void
}

const Ctx = createContext<Studio | null>(null)
export const useStudio = () => useContext(Ctx)!
export const statusOf = (s: Snapshot, id: EngineId): EngineStatus => s.engines.find((e) => e.id === id)!

type Ask =
  | { kind: 'start'; id: EngineId; result: Extract<StartResult, { ok: false }> }
  | { kind: 'stop'; id: EngineId; message: string; canForce: boolean }

export function StudioProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [system, setSystem] = useState<SystemInfo | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [view, setView] = useState<View>('home')
  const [projectId, setProjectId] = useState<string | null>(null)
  const [busy, setBusy] = useState<Studio['busy']>({})
  const [ask, setAsk] = useState<Ask | null>(null)

  useEffect(() => {
    void window.studio.snapshot().then(setSnapshot)
    void window.studio.system().then(setSystem)
    void window.studio.settings().then(setSettings)
    void window.studio.projects().then(setProjects)
    return window.studio.onSnapshot(setSnapshot)
  }, [])

  const during = useCallback(async <T,>(id: EngineId, what: 'starting' | 'stopping', job: () => Promise<T>) => {
    setBusy((b) => ({ ...b, [id]: what }))
    try { return await job() } finally { setBusy((b) => ({ ...b, [id]: undefined })) }
  }, [])

  const start = useCallback(async (id: EngineId, force = false) => {
    setAsk(null)
    const result = await during(id, 'starting', () => window.studio.startEngine(id, force))
    if (!result.ok) setAsk({ kind: 'start', id, result })
  }, [during])

  const stop = useCallback(async (id: EngineId, force = false) => {
    setAsk(null)
    const r = await during(id, 'stopping', () => window.studio.stopEngine(id, force))
    if (!r.ok) setAsk({ kind: 'stop', id, message: r.message, canForce: r.message.includes('still open') })
    return r.ok
  }, [during])

  if (!snapshot || !settings) return <div className="boot">Opening studio</div>

  const switchTo = async (id: EngineId, running: EngineId[]) => {
    for (const other of running) if (!(await stop(other))) return
    await start(id)
  }

  const value: Studio = {
    snapshot, system, settings, setSettings, projects, setProjects, view, projectId, busy,
    go: (v, project) => { setView(v); if (project !== undefined) setProjectId(project) },
    start: (id) => void start(id),
    stop: (id) => void stop(id),
    pick: (id) => void window.studio.pickEnginePath(id).then(setSettings)
  }

  return (
    <Ctx.Provider value={value}>
      {children}
      {ask && <Question ask={ask} snapshot={snapshot} close={() => setAsk(null)} start={start} stop={stop} switchTo={switchTo} />}
    </Ctx.Provider>
  )
}

function Question({ ask, snapshot, close, start, stop, switchTo }: {
  ask: Ask; snapshot: Snapshot; close(): void
  start(id: EngineId, force?: boolean): void
  stop(id: EngineId, force?: boolean): void
  switchTo(id: EngineId, running: EngineId[]): void
}) {
  const { name } = engineInfo(ask.id)
  if (ask.kind === 'stop')
    return (
      <Dialog title={ask.canForce ? `${name} is still open` : `${name} cannot be stopped from here`} close={close}
        actions={<>
          <button onClick={close}>{ask.canForce ? 'Leave it open' : 'Close'}</button>
          {ask.canForce && <button className="danger" onClick={() => stop(ask.id, true)}>Force stop</button>}
        </>}>
        <p>{ask.message}</p>
        {ask.canForce && <p>Force stop ends it at once. Anything you have not saved in {name} is lost.</p>}
      </Dialog>
    )

  const r = ask.result
  if (r.reason === 'conflict') {
    const names = r.running.map((x) => engineInfo(x).name).join(' and ')
    const ours = r.running.every((x) => statusOf(snapshot, x).state === 'running')
    return (
      <Dialog title={`Stop ${names} first?`} close={close}
        actions={<>
          <button onClick={close}>Cancel</button>
          <button onClick={() => start(ask.id, true)}>Run both</button>
          {ours && <button className="primary" onClick={() => switchTo(ask.id, r.running)}>Stop and start {name}</button>}
        </>}>
        <p>{names} and {name} both need a lot of memory and graphics power. Running them together can slow the PC down badly.</p>
        {!ours && <p>{names} was opened outside this app. Close it in its own window, then start {name} again.</p>}
      </Dialog>
    )
  }
  if (r.reason === 'low-memory')
    return (
      <Dialog title="Memory is low" close={close}
        actions={<><button onClick={close}>Cancel</button><button className="primary" onClick={() => start(ask.id, true)}>Start anyway</button></>}>
        <p>{r.freeGb.toFixed(1)} GB is free. {name} works best with about {r.needsGb} GB. Closing browser tabs or other programs helps.</p>
      </Dialog>
    )
  return <Dialog title={`${name} did not start`} close={close} actions={<button onClick={close}>Close</button>}><p>{r.message}</p></Dialog>
}
