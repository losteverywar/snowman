import { useEffect, useId, useRef, type ReactNode } from 'react'
import type { EngineStatus, MemorySample } from '../../shared/types'
import { gb, time } from './format'

export function Dialog({ title, children, actions, close }: { title: string; children: ReactNode; actions: ReactNode; close(): void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); close() }}>
      <h2 id={id}>{title}</h2>
      {children}
      <div className="actions">{actions}</div>
    </dialog>
  )
}

export function Panel({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      <header><h2>{title}</h2>{aside && <div className="aside">{aside}</div>}</header>
      <div className="body">{children}</div>
    </section>
  )
}

const LABEL = { 'not-found': 'Not installed', stopped: 'Stopped', running: 'Running', external: 'Open outside the app' }

export function State({ status }: { status: EngineStatus }) {
  return <span className={`state ${status.state}`}><i />{LABEL[status.state]}</span>
}

export function Link({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} onClick={(e) => { e.preventDefault(); void window.studio.openExternal(href) }}>{children}</a>
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label className="switch">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

const SLOTS = 120

export function MemoryChart({ samples }: { samples: MemorySample[] }) {
  const last = samples[samples.length - 1]
  if (!last) return null
  const x = (i: number) => ((SLOTS - samples.length + i) / (SLOTS - 1)) * 100
  const y = (s: MemorySample) => 100 - (s.usedMb / s.totalMb) * 100
  const line = samples.map((s, i) => `${x(i).toFixed(2)},${y(s).toFixed(2)}`).join(' ')
  return (
    <figure className="chart">
      <div className="plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Memory in use: ${gb(last.usedMb)} of ${gb(last.totalMb)}`}>
          {[25, 50, 75].map((v) => <line key={v} x1="0" x2="100" y1={v} y2={v} />)}
          <polygon points={`${x(0)},100 ${line} 100,100`} />
          <polyline points={line} />
        </svg>
        <span className="top">{gb(last.totalMb)}</span><span className="mid">{gb(last.totalMb / 2)}</span><span className="zero">0</span>
      </div>
      <figcaption><span>Since {time(samples[0].at)}</span><span>Now</span></figcaption>
    </figure>
  )
}
