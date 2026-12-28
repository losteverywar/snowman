import { contextBridge, ipcRenderer } from 'electron'
import type { Snapshot, StudioApi } from '../shared/types'

const call = (name: string) => (...args: unknown[]) => ipcRenderer.invoke(name, ...args)

const api: StudioApi = {
  snapshot: call('snapshot'),
  onSnapshot: (cb) => {
    const fn = (_: unknown, s: Snapshot) => cb(s)
    ipcRenderer.on('snapshot', fn)
    return () => { ipcRenderer.off('snapshot', fn) }
  },
  system: call('system'),
  startEngine: call('engine:start'),
  stopEngine: call('engine:stop'),
  pickEnginePath: call('engine:pick'),
  settings: call('settings:get'),
  saveSettings: call('settings:save'),
  keys: call('keys:get'),
  setKey: call('keys:set'),
  projects: call('projects:list'),
  addProject: call('projects:add'),
  refreshProject: call('projects:refresh'),
  setNotes: call('projects:notes'),
  removeProject: call('projects:remove'),
  openExternal: call('open')
}

contextBridge.exposeInMainWorld('studio', api)
