import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { join } from 'node:path'
import { engineInfo, ENGINE_IDS } from '../shared/engines'
import type { EngineId, KeyName, Result, Settings } from '../shared/types'
import { log, refresh, start, stop } from './engines'
import { fetchProject } from './github'
import * as store from './store'
import { systemInfo } from './system'

let win: BrowserWindow | null = null

function openWeb(url: string): void {
  if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1040, minHeight: 680, show: false,
    backgroundColor: '#17191c', title: 'Snowman Studio',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#17191c', symbolColor: '#aeb4bb', height: 40 },
    webPreferences: { preload: join(__dirname, '../preload/index.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  win.once('ready-to-show', () => win?.show())
  win.on('closed', () => { win = null })
  win.webContents.setWindowOpenHandler(({ url }) => { openWeb(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
}

function handle<A extends unknown[], R>(name: string, fn: (...args: A) => R | Promise<R>): void {
  ipcMain.handle(name, (e: IpcMainInvokeEvent, ...args) => {
    if (e.senderFrame !== win?.webContents.mainFrame) throw new Error('Not allowed')
    return fn(...(args as A))
  })
}

async function attempt<T>(fn: () => T | Promise<T>): Promise<Result<T>> {
  try { return { ok: true, value: await fn() } } catch (e) { return { ok: false, message: (e as Error).message } }
}

function checkId(id: EngineId): EngineId {
  if (!ENGINE_IDS.includes(id)) throw new Error('Unknown program')
  return id
}

async function push(): Promise<void> {
  const snapshot = await refresh()
  win?.webContents.send('snapshot', snapshot)
}

function register(): void {
  handle('snapshot', refresh)
  let info: ReturnType<typeof systemInfo> | undefined
  handle('system', () => (info ??= systemInfo()))

  handle('engine:start', async (id: EngineId, force: boolean) => {
    const r = await start(checkId(id), force === true)
    void push()
    return r
  })
  handle('engine:stop', async (id: EngineId, force: boolean) => {
    const r = await stop(checkId(id), force === true)
    void push()
    return r
  })
  handle('engine:pick', async (id: EngineId) => {
    const r = await dialog.showOpenDialog(win!, {
      title: `Choose the ${engineInfo(checkId(id)).name} program`,
      properties: ['openFile'],
      filters: process.platform === 'win32' ? [{ name: 'Programs', extensions: ['exe'] }] : []
    })
    if (!r.canceled) {
      store.setEnginePath(id, r.filePaths[0])
      log(`${engineInfo(id).name} location changed`)
      void push()
    }
    return store.settings()
  })

  handle('settings:get', store.settings)
  handle('settings:save', (s: Settings) => attempt(() => { store.saveSettings(s); void push(); return store.settings() }))
  handle('keys:get', store.keyStatus)
  handle('keys:set', (name: KeyName, value: string) => attempt(() => { store.setKey(name, String(value)); return store.keyStatus() }))

  handle('projects:list', store.projects)
  handle('projects:add', (url: string) => attempt(async () => {
    const p = await fetchProject(String(url))
    const old = store.projects().find((x) => x.id === p.id)
    if (old) throw new Error(`${p.id} is already in your library.`)
    store.putProject(p)
    log(`${p.id} added to Projects`)
    void push()
    return p
  }))
  handle('projects:refresh', (id: string) => attempt(async () => {
    const old = store.projects().find((x) => x.id === id)
    if (!old) throw new Error('That project is no longer in your library.')
    const fresh = await fetchProject(old.url, old)
    // Notes may have been edited while GitHub was answering.
    fresh.notes = store.projects().find((x) => x.id === id)?.notes ?? fresh.notes
    if (fresh.id !== id) store.dropProject(id)
    store.putProject(fresh)
    return fresh
  }))
  handle('projects:notes', (id: string, notes: string) => {
    const p = store.projects().find((x) => x.id === id)
    if (p) store.putProject({ ...p, notes: String(notes).slice(0, 20_000) })
  })
  handle('projects:remove', (id: string) => { store.dropProject(id); return store.projects() })
  handle('open', openWeb)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus() })
  void app.whenReady().then(() => {
    store.load()
    register()
    createWindow()
    setInterval(() => { if (win && !win.isMinimized()) void push() }, 5000)
  })
  app.on('window-all-closed', () => app.quit())
}
