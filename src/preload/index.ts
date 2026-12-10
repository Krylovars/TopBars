import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  // Открыть или закрыть панель TopBars
  togglePanel: (): Promise<boolean> => ipcRenderer.invoke('toggle-panel'),
  // Закрыть приложение (кнопка-крестик)
  quitApp: (): Promise<boolean> => ipcRenderer.invoke('quit-app'),
  // Вкладки из apps.json (приложения и команды)
  getTabs: () => ipcRenderer.invoke('tabs:list'),
  // Запуск приложения по id
  launchApp: (id: string): Promise<boolean> => ipcRenderer.invoke('apps:launch', id),
  // Скопировать текст в буфер обмена
  copyText: (text: string): Promise<boolean> => ipcRenderer.invoke('clipboard:write', text)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore: window доступен только в renderer-процессе
  window.electron = electronAPI
  // @ts-ignore: window доступен только в renderer-процессе
  window.api = api
}
