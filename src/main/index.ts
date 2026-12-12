import { app, BrowserWindow, clipboard, ipcMain, nativeImage, screen, shell } from 'electron'
import { exec, spawn } from 'child_process'
import { basename, extname, join } from 'path'
import { is } from '@electron-toolkit/utils'
import {
  loadTabs,
  type AppConfig,
  type AppType,
  type CommandItem,
  type TabConfig,
  type TabType
} from './apps'

// Размеры свёрнутой полоски
const COLLAPSED_WIDTH = 140
const COLLAPSED_HEIGHT = 12

// Размеры открытой панели
const EXPANDED_WIDTH = 720
const EXPANDED_HEIGHT = 360

// Область у верхнего края, при наведении на которую появляется полоска
const TRIGGER_WIDTH = 200
const TRIGGER_HEIGHT = 20

type LauncherApp = {
  id: string
  name: string
  type: AppType
  path?: string
  args: string[]
  command?: string
  icon: string
}

type LoadedTab = {
  id: string
  name: string
  type: TabType
  icon: string
  apps: LauncherApp[]
  commands: CommandItem[]
}

let mainWindow: BrowserWindow | null = null
let isPanelExpanded = false
let cursorWatcher: ReturnType<typeof setInterval> | null = null
let launcherApps = new Map<string, LauncherApp>()
let tabs: LoadedTab[] = []

function getWindowPosition(width: number): { x: number; y: number } {
  const { workArea } = screen.getPrimaryDisplay()

  return {
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y
  }
}

function applyPanelState(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return

  const width = isPanelExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH
  const height = isPanelExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT
  const position = getWindowPosition(width)

  mainWindow.setBounds({ ...position, width, height })
}

function startCursorWatcher(): void {
  cursorWatcher = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return

    // Раскрытая панель не скрывается сама — только по кнопке.
    if (isPanelExpanded) return

    const cursor = screen.getCursorScreenPoint()
    const { workArea } = screen.getPrimaryDisplay()

    const triggerX = workArea.x + Math.round((workArea.width - TRIGGER_WIDTH) / 2)

    const isInsideTriggerZone =
      cursor.x >= triggerX &&
      cursor.x <= triggerX + TRIGGER_WIDTH &&
      cursor.y >= workArea.y &&
      cursor.y <= workArea.y + TRIGGER_HEIGHT

    if (isInsideTriggerZone) {
      if (!mainWindow.isVisible()) {
        mainWindow.showInactive()
      }
    } else if (mainWindow.isVisible()) {
      mainWindow.hide()
    }
  }, 50)
}

function stopCursorWatcher(): void {
  if (cursorWatcher) {
    clearInterval(cursorWatcher)
    cursorWatcher = null
  }
}

function buildScriptCommand(item: AppConfig): string | undefined {
  if (!item.script) return undefined

  const args = (item.args ?? []).map((arg) => `"${arg}"`).join(' ')
  return `"${item.script}"${args ? ` ${args}` : ''}`
}

async function resolveIcon(item: AppConfig, type: AppType): Promise<string> {
  if (item.icon) {
    const customIcon = nativeImage.createFromPath(item.icon)

    if (!customIcon.isEmpty()) {
      return customIcon.toDataURL()
    }
  }

  const fallbackPath = type === 'app' && item.path ? item.path : app.getPath('home')
  const icon = await app.getFileIcon(fallbackPath, { size: 'large' })

  return icon.toDataURL()
}

function runCommand(command: string): Promise<boolean> {
  return new Promise((resolve) => {
    exec(command, { windowsHide: true }, (error) => {
      if (error) {
        console.error('Ошибка выполнения команды:', error)
        resolve(false)
        return
      }

      resolve(true)
    })
  })
}

function resolveTabType(tab: TabConfig): TabType {
  if (tab.type === 'apps' || tab.type === 'commands') return tab.type

  return Array.isArray(tab.commands) && tab.commands.length > 0 ? 'commands' : 'apps'
}

async function resolveTabIcon(icon: string | undefined, type: TabType): Promise<string> {
  const fallback = type === 'apps' ? 'apps' : 'terminal'
  const value = icon?.trim()

  if (!value) return fallback

  // Если это путь к картинке — вернём data URL, иначе считаем пресетом.
  const customIcon = nativeImage.createFromPath(value)

  return customIcon.isEmpty() ? value : customIcon.toDataURL()
}

async function buildTabApps(items: AppConfig[], tabIndex: number): Promise<LauncherApp[]> {
  const result: LauncherApp[] = []
  const seen = new Set<string>()

  for (const [index, item] of items.entries()) {
    const type: AppType = item.type === 'bat' ? 'bat' : 'app'

    if (type === 'app') {
      if (!item.path) {
        console.warn('Пропущено приложение без path:', item)
        continue
      }

      const appPath = item.path
      const normalizedPath = appPath.toLowerCase()

      if (seen.has(normalizedPath)) continue
      seen.add(normalizedPath)

      try {
        const launcher: LauncherApp = {
          id: `app:${normalizedPath}`,
          name: item.name ?? basename(appPath, extname(appPath)),
          type,
          path: appPath,
          args: item.args ?? [],
          icon: await resolveIcon(item, type)
        }

        result.push(launcher)
        launcherApps.set(launcher.id, launcher)
      } catch (error) {
        console.warn('Не удалось загрузить приложение:', appPath, error)
      }

      continue
    }

    const command = item.command ?? buildScriptCommand(item)

    if (!command) {
      console.warn('Пропущено bat-действие без command/script:', item)
      continue
    }

    try {
      const launcher: LauncherApp = {
        id: `bat:${tabIndex}:${index}`,
        name: item.name ?? `Действие ${index + 1}`,
        type: 'bat',
        args: [],
        command,
        icon: await resolveIcon(item, 'bat')
      }

      result.push(launcher)
      launcherApps.set(launcher.id, launcher)
    } catch (error) {
      console.warn('Не удалось загрузить bat-действие:', item, error)
    }
  }

  return result
}

function normalizeFields(fields: CommandItem['fields']): CommandItem['fields'] {
  if (!Array.isArray(fields)) return undefined

  const normalized = fields
    .filter((field) => field && typeof field.key === 'string' && field.key.trim().length > 0)
    .map((field) => ({
      key: field.key.trim(),
      ...(typeof field.label === 'string' && field.label.trim()
        ? { label: field.label.trim() }
        : {}),
      ...(typeof field.placeholder === 'string' ? { placeholder: field.placeholder } : {}),
      ...(typeof field.default === 'string' ? { default: field.default } : {})
    }))

  return normalized.length > 0 ? normalized : undefined
}

function normalizeCommands(items: CommandItem[] | undefined): CommandItem[] {
  return (Array.isArray(items) ? items : [])
    .filter((item) => typeof item?.command === 'string' && item.command.trim().length > 0)
    .map((item) => {
      const fields = normalizeFields(item.fields)

      return {
        name: item.name || item.command,
        command: item.command,
        ...(item.editable === true ? { editable: true } : {}),
        ...(fields ? { fields } : {})
      }
    })
}

async function loadTabsData(): Promise<void> {
  const configTabs = await loadTabs()
  const loaded: LoadedTab[] = []

  launcherApps = new Map()

  for (const [index, tab] of configTabs.entries()) {
    const type = resolveTabType(tab)
    const name = tab.name?.trim() || (type === 'apps' ? 'Приложения' : `Команды ${index + 1}`)
    const icon = await resolveTabIcon(tab.icon, type)
    const id = `tab:${index}`

    if (type === 'commands') {
      loaded.push({
        id,
        name,
        type,
        icon,
        apps: [],
        commands: normalizeCommands(tab.commands)
      })
      continue
    }

    loaded.push({
      id,
      name,
      type,
      icon,
      apps: await buildTabApps(Array.isArray(tab.apps) ? tab.apps : [], index),
      commands: []
    })
  }

  tabs = loaded
}

function createWindow(): void {
  const position = getWindowPosition(COLLAPSED_WIDTH)

  isPanelExpanded = false

  mainWindow = new BrowserWindow({
    width: COLLAPSED_WIDTH,
    height: COLLAPSED_HEIGHT,
    x: position.x,
    y: position.y,

    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    roundedCorners: false,
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    autoHideMenuBar: true,

    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    startCursorWatcher()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// Панель раскрывается и закрывается только по клику на ручку.
ipcMain.handle('toggle-panel', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false

  isPanelExpanded = !isPanelExpanded
  applyPanelState()

  return isPanelExpanded
})

// Кнопка-крестик: сворачивает панель, не завершая приложение.
ipcMain.handle('hide-panel', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false

  isPanelExpanded = false
  applyPanelState()

  return false
})

// Кнопка «Выйти»: завершает приложение.
ipcMain.handle('quit-app', () => {
  app.quit()
  return true
})

ipcMain.handle('tabs:list', () =>
  tabs.map((tab) => ({
    id: tab.id,
    name: tab.name,
    type: tab.type,
    icon: tab.icon,
    apps: tab.apps.map(({ id, name, type, icon }) => ({ id, name, type, icon })),
    commands: tab.commands
  }))
)

ipcMain.handle('apps:launch', async (_event, id: string) => {
  const target = launcherApps.get(id)
  if (!target) return false

  if (target.type === 'bat') {
    return target.command ? runCommand(target.command) : false
  }

  const appPath = target.path
  if (!appPath) return false

  if (target.args.length > 0) {
    const child = spawn(appPath, target.args, {
      detached: true,
      stdio: 'ignore'
    })

    child.on('error', (error) => {
      console.error('Не удалось запустить приложение:', appPath, error)
    })

    child.unref()

    return true
  }

  const error = await shell.openPath(appPath)
  return error === ''
})

ipcMain.handle('clipboard:write', (_event, text: string) => {
  clipboard.writeText(typeof text === 'string' ? text : '')
  return true
})

app.whenReady().then(async () => {
  await loadTabsData()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  stopCursorWatcher()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
