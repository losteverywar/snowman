import { execFile } from 'node:child_process'
import os from 'node:os'
import { promisify } from 'node:util'
import type { Gpu, MemorySample, SystemInfo } from '../shared/types'
import { parseGpus, parsePs, parseTasklist, type Proc } from './parse'

const run = promisify(execFile)
const opts = { windowsHide: true, timeout: 15_000, maxBuffer: 8 << 20 }

export async function processes(): Promise<Proc[]> {
  if (process.platform === 'win32') return parseTasklist((await run('tasklist', ['/FO', 'CSV', '/NH'], opts)).stdout)
  return parsePs((await run('ps', ['-eo', 'pid=,rss=,comm='], opts)).stdout)
}

export function memorySample(): MemorySample {
  const total = os.totalmem()
  return { at: Date.now(), usedMb: Math.round((total - os.freemem()) / 1048576), totalMb: Math.round(total / 1048576) }
}

// The registry holds the real size. The usual WMI field stops counting at 4 GB.
const GPU_QUERY = `
$key = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*'
Get-ItemProperty $key -ErrorAction SilentlyContinue | Where-Object { $_.DriverDesc } |
  ForEach-Object { [pscustomobject]@{ name = $_.DriverDesc; vram = $_.'HardwareInformation.qwMemorySize' } } |
  ConvertTo-Json -Compress`

async function gpus(): Promise<Gpu[]> {
  if (process.platform !== 'win32') return []
  try {
    return parseGpus((await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', GPU_QUERY], opts)).stdout)
  } catch {
    return []
  }
}

export async function systemInfo(): Promise<SystemInfo> {
  const cpus = os.cpus()
  return {
    os: os.version(),
    cpu: cpus[0]?.model.replace(/\s+/g, ' ').trim() || 'Unknown processor',
    cores: cpus.length,
    totalMemMb: Math.round(os.totalmem() / 1048576),
    gpus: await gpus()
  }
}
