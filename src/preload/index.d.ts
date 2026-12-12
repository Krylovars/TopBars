import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface TopBarsApp {
    id: string
    name: string
    type: 'app' | 'bat'
    icon: string
  }

  interface TopBarsCommandField {
    key: string
    label?: string
    placeholder?: string
    default?: string
  }

  interface TopBarsCommand {
    name: string
    command: string
    editable?: boolean
    fields?: TopBarsCommandField[]
  }

  interface TopBarsTab {
    id: string
    name: string
    type: 'apps' | 'commands'
    icon: string
    apps: TopBarsApp[]
    commands: TopBarsCommand[]
  }

  interface TopBarsAPI {
    togglePanel: () => Promise<boolean>
    hidePanel: () => Promise<boolean>
    quitApp: () => Promise<boolean>
    getTabs: () => Promise<TopBarsTab[]>
    launchApp: (id: string) => Promise<boolean>
    copyText: (text: string) => Promise<boolean>
  }

  interface Window {
    electron: ElectronAPI
    api: TopBarsAPI
  }
}
