import { app } from 'electron'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { dirname, join } from 'path'

export type AppType = 'app' | 'bat'

export type AppConfig = {
  type?: AppType
  path?: string
  name?: string
  args?: string[]
  command?: string
  script?: string
  icon?: string
}

export type CommandField = {
  key: string
  label?: string
  placeholder?: string
  default?: string
}

export type CommandItem = {
  name: string
  command: string
  // Спец-флаг: перед копированием открыть окно ввода и подставить значения.
  editable?: boolean
  fields?: CommandField[]
}

export type TabType = 'apps' | 'commands'

export type TabConfig = {
  name?: string
  type?: TabType
  icon?: string
  apps?: AppConfig[]
  commands?: CommandItem[]
}

type LegacyCommandGroup = {
  name: string
  commands: CommandItem[]
}

type ConfigFile = {
  tabs?: TabConfig[]
  apps?: AppConfig[]
  commandGroups?: LegacyCommandGroup[]
}

const EMPTY_CONFIG: ConfigFile = { tabs: [] }

// Шаблон конфига внутри сборки (в dev — папка config в корне проекта).
function getBundledConfigPath(): string {
  return join(__dirname, '../../config/apps.json')
}

// Гарантирует, что файл конфига существует. Если его нет — создаёт из шаблона.
async function ensureConfigFile(targetPath: string, templatePath: string): Promise<boolean> {
  try {
    await readFile(targetPath, 'utf-8')
    return true
  } catch {
    // Файла нет — создадим его ниже.
  }

  let content = JSON.stringify(EMPTY_CONFIG, null, 2)

  try {
    content = await readFile(templatePath, 'utf-8')
  } catch {
    // Шаблона нет — остаётся пустой конфиг.
  }

  try {
    await mkdir(dirname(targetPath), { recursive: true })
    await writeFile(targetPath, content, 'utf-8')
    return true
  } catch (error) {
    console.error('Не удалось создать конфиг по пути:', targetPath, error)
    return false
  }
}

async function getConfigPath(): Promise<string> {
  // В разработке читаем файл из папки config в корне проекта.
  if (!app.isPackaged) {
    return getBundledConfigPath()
  }

  // В собранном приложении — рядом с exe, в папке установки.
  const installConfigPath = join(dirname(app.getPath('exe')), 'config', 'apps.json')

  if (await ensureConfigFile(installConfigPath, getBundledConfigPath())) {
    return installConfigPath
  }

  // Запасной вариант — AppData, если папка установки недоступна для записи.
  const userPath = join(app.getPath('userData'), 'apps.json')
  await ensureConfigFile(userPath, getBundledConfigPath())

  return userPath
}

async function readConfig(): Promise<ConfigFile> {
  const configPath = await getConfigPath()

  try {
    const raw = await readFile(configPath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<ConfigFile>

    return {
      tabs: Array.isArray(parsed.tabs) ? parsed.tabs : undefined,
      apps: Array.isArray(parsed.apps) ? parsed.apps : [],
      commandGroups: Array.isArray(parsed.commandGroups) ? parsed.commandGroups : []
    }
  } catch (error) {
    console.error('Не удалось прочитать apps.json:', error)
    return { tabs: [], apps: [], commandGroups: [] }
  }
}

export async function loadTabs(): Promise<TabConfig[]> {
  const config = await readConfig()

  if (config.tabs && config.tabs.length > 0) {
    return config.tabs.filter((tab) => tab && typeof tab === 'object')
  }

  // Обратная совместимость со старым форматом: apps + commandGroups.
  const tabs: TabConfig[] = []

  if (config.apps && config.apps.length > 0) {
    tabs.push({
      name: 'Приложения',
      type: 'apps',
      icon: 'apps',
      apps: config.apps
    })
  }

  for (const group of config.commandGroups ?? []) {
    tabs.push({
      name: group.name || 'Команды',
      type: 'commands',
      icon: 'terminal',
      commands: Array.isArray(group.commands) ? group.commands : []
    })
  }

  return tabs
}
