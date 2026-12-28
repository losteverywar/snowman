import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import { basename, dirname, join } from 'node:path'
import { conflicts, engineInfo, ENGINE_IDS } from '../shared/engines'
import type { ActivityEntry, EngineId, EngineStatus, MemorySample, Result, Snapshot, StartResult } from '../shared/types'
import { settings } from './store'
import { memorySample, processes } from './system'

const children = new Map<EngineId, { proc: ChildProcess; startedAt: number }>()
const errors = new Map<EngineId, string>()
const memory: MemorySample[] = []
const activity: ActivityEntry[] = []
let statuses: EngineStatus[] = []

export function log(text: string, kind: ActivityEntry['kind'] = 'info'): void {
  activity.unshift({ at: Date.now(), text, kind })
  activity.length = Math.min(activity.length, 100)
}

function blenderInstalls(): string[] {
  const root = join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Blender Foundation')
  if (!existsSync(root)) return []
  return readdirSync(root)
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    .map((d) => join(root, d, 'blender.exe'))
}

/** Usual install locations. The person can choose another one in Settings. */
function candidates(id: EngineId): string[] {
  if (process.platform !== 'win32') return []
  const local = process.env.LOCALAPPDATA ?? join(os.homedir(), 'AppData', 'Local')
  const files = process.env.ProgramFiles ?? 'C:\\Program Files'
  switch (id) {
    case 'jan':
      return [join(local, 'Programs', 'jan', 'Jan.exe'), join(local, 'Jan', 'Jan.exe'), join(files, 'Jan', 'Jan.exe')]
    case 'anythingllm':
      return [join(local, 'Programs', 'AnythingLLM', 'AnythingLLM.exe'), join(local, 'Programs', 'anythingllm-desktop', 'AnythingLLM.exe')]
    case 'invokeai':
      return [local, files].flatMap((base) =>
        ['Invoke Community Edition', 'invoke-community-edition'].map((d) =>
          join(base, ...(base === local ? ['Programs'] : []), d, 'Invoke Community Edition.exe')))
    case 'blender':
      return blenderInstalls()
  }
}

export function enginePath(id: EngineId): string | null {
  const chosen = settings().engines[id].path
  if (chosen) return existsSync(chosen) ? chosen : null
  return candidates(id).find((p) => existsSync(p)) ?? null
}

function reachable(endpoint: string): Promise<boolean> {
  const u = new URL(endpoint)
  return new Promise((resolve) => {
    const s = net.connect({ host: u.hostname.replace(/[[\]]/g, ''), port: Number(u.port || 80) })
    const done = (v: boolean) => { s.destroy(); resolve(v) }
    s.setTimeout(700, () => done(false)).once('connect', () => done(true)).once('error', () => done(false))
  })
}

let pending: Promise<Snapshot> | null = null

export function refresh(): Promise<Snapshot> {
  pending ??= collect().finally(() => { pending = null })
  return pending
}

async function collect(): Promise<Snapshot> {
  const procs = await processes().catch(() => [])
  statuses = await Promise.all(ENGINE_IDS.map(async (id): Promise<EngineStatus> => {
    const { approved, endpoint } = settings().engines[id]
    const path = enginePath(id)
    const child = children.get(id)
    // Linux shortens process names to 15 characters.
    const exe = path && basename(path).toLowerCase()
    const own = exe ? procs.filter((p) => p.name === exe || (p.name.length === 15 && exe.startsWith(p.name))) : []
    return {
      id, path, approved,
      state: child ? 'running' : own.length ? 'external' : path ? 'stopped' : 'not-found',
      memoryMb: Math.round(own.reduce((n, p) => n + p.memMb, 0)),
      startedAt: child?.startedAt ?? null,
      apiReachable: endpoint ? await reachable(endpoint) : null,
      lastError: errors.get(id) ?? null
    }
  }))
  memory.push(memorySample())
  if (memory.length > 120) memory.shift()
  return { engines: statuses, memory, activity }
}

const starting = new Set<EngineId>()

export async function start(id: EngineId, force: boolean): Promise<StartResult> {
  const fail = (message: string): StartResult => ({ ok: false, reason: 'error', message })
  if (starting.has(id)) return fail(`${engineInfo(id).name} is already starting.`)
  starting.add(id)
  try {
    const info = engineInfo(id)
    await refresh()
    const now = statuses.find((s) => s.id === id)!
    if (!now.approved) return fail(`${info.name} is not approved to run. You can approve it in Settings.`)
    if (!now.path) return fail(`${info.name} was not found on this PC. Install it, or choose its location in Settings.`)
    if (now.state !== 'stopped') return fail(`${info.name} is already running.`)

    if (!force) {
      const running = statuses.filter((s) => s.state === 'running' || s.state === 'external').map((s) => s.id)
      const blocked = conflicts(id, running, settings().oneHeavyTask)
      if (blocked.length) return { ok: false, reason: 'conflict', running: blocked }
      const freeGb = os.freemem() / 1024 ** 3
      if (settings().memoryWarning && freeGb < info.needsGb)
        return { ok: false, reason: 'low-memory', freeGb, needsGb: info.needsGb }
    }

    const path = now.path
    errors.delete(id)
    const env = { ...process.env }
    delete env.ELECTRON_RUN_AS_NODE
    const proc = spawn(path, [], { cwd: dirname(path), detached: true, stdio: 'ignore', env })
    await new Promise<void>((resolve, reject) => proc.once('spawn', resolve).once('error', reject))
    proc.unref()
    children.set(id, { proc, startedAt: Date.now() })
    log(`${info.name} started`)
    proc.once('exit', (code) => {
      children.delete(id)
      if (code) errors.set(id, `${info.name} closed with code ${code}.`)
      log(`${info.name} closed`, code ? 'warn' : 'info')
    })
    return { ok: true }
  } catch (e) {
    const message = `${engineInfo(id).name} could not start: ${(e as Error).message}`
    errors.set(id, message)
    log(message, 'warn')
    return fail(message)
  } finally {
    starting.delete(id)
  }
}

/** Asks the program to close, so it can offer to save work. `force` ends it at once. */
export async function stop(id: EngineId, force: boolean): Promise<Result<null>> {
  const child = children.get(id)
  const { name } = engineInfo(id)
  if (!child) return { ok: false, message: `${name} was not started from here, so close it in its own window.` }
  const pid = child.proc.pid!
  const closed = new Promise<boolean>((resolve) => {
    child.proc.once('exit', () => resolve(true))
    setTimeout(() => resolve(false), force ? 4000 : 8000)
  })
  if (process.platform === 'win32') {
    execFile('taskkill', ['/PID', String(pid), '/T', ...(force ? ['/F'] : [])], { windowsHide: true }, () => {})
  } else {
    try { process.kill(-pid, force ? 'SIGKILL' : 'SIGTERM') } catch { /* already gone */ }
  }
  if (await closed) return { ok: true, value: null }
  return { ok: false, message: `${name} is still open. It may be asking you to save your work.` }
}
