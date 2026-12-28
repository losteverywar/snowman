import { engineInfo } from '../../../shared/engines'
import type { EngineId } from '../../../shared/types'
import { statusOf, useStudio } from '../studio'

/** The one action that makes sense for a program right now. */
export function EngineButton({ id, primary = false }: { id: EngineId; primary?: boolean }) {
  const { snapshot, busy, start, stop, go } = useStudio()
  const s = statusOf(snapshot, id)
  const info = engineInfo(id)
  if (busy[id]) return <button disabled>{busy[id] === 'starting' ? 'Starting' : 'Stopping'}</button>
  if (s.state === 'running') return <button onClick={() => stop(id)}>Stop</button>
  if (s.state === 'external') return <button disabled title={`Close ${info.name} in its own window`}>In use</button>
  if (s.state === 'not-found') return <button onClick={() => void window.studio.openExternal(info.downloadUrl)}>Get {info.name}</button>
  if (!s.approved) return <button onClick={() => go('settings')}>Approve</button>
  return <button className={primary ? 'primary' : ''} onClick={() => start(id)}>Start</button>
}
