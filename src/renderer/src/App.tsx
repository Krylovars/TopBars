import { useEffect, useState } from 'react'
import './App.scss'
import { Applications } from './components/Applications/Applications'
import { Commands } from './components/Commands/Commands'
import { PanelHandle } from './components/PanelHandle/PanelHandle'

function Icon({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function TabIcon({ icon }: { icon: string }): React.JSX.Element {
  if (icon.startsWith('data:')) {
    return <img className="topbars__tab-image" src={icon} alt="" draggable={false} />
  }

  switch (icon) {
    case 'terminal':
      return (
        <Icon>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </Icon>
      )
    case 'git':
      return (
        <Icon>
          <circle cx="6" cy="5" r="2.4" />
          <circle cx="6" cy="19" r="2.4" />
          <circle cx="18" cy="9" r="2.4" />
          <path d="M6 7.4v9.2" />
          <path d="M18 11.4c0 2.7-2.6 4.1-6 4.1H8.4" />
        </Icon>
      )
    case 'docker':
      return (
        <Icon>
          <path d="M21 8.5 12 3.5 3 8.5v7L12 20.5l9-5z" />
          <path d="M3 8.5 12 13.5l9-5" />
          <path d="M12 13.5v7" />
        </Icon>
      )
    case 'windows':
      return (
        <Icon>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8" />
          <path d="M12 16v4" />
        </Icon>
      )
    case 'folder':
      return (
        <Icon>
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </Icon>
      )
    case 'code':
      return (
        <Icon>
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </Icon>
      )
    case 'database':
      return (
        <Icon>
          <ellipse cx="12" cy="5.5" rx="8" ry="3" />
          <path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
          <path d="M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
        </Icon>
      )
    case 'globe':
      return (
        <Icon>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3c2.5 2.5 4 5.6 4 9s-1.5 6.5-4 9c-2.5-2.5-4-5.6-4-9s1.5-6.5 4-9z" />
        </Icon>
      )
    case 'cloud':
      return (
        <Icon>
          <path d="M6.5 18a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.6 1.6A3.7 3.7 0 0 1 17.5 18z" />
        </Icon>
      )
    case 'bolt':
      return (
        <Icon>
          <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" />
        </Icon>
      )
    case 'apps':
      return (
        <Icon>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </Icon>
      )
    default:
      return (
        <Icon>
          <polygon points="12 2.5 15 9 22 9.5 16.7 14.2 18.4 21 12 17.3 5.6 21 7.3 14.2 2 9.5 9 9" />
        </Icon>
      )
  }
}

function CloseIcon(): React.JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </svg>
  )
}

function PowerIcon(): React.JSX.Element {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v9" />
      <path d="M6.4 6.4a8 8 0 1 0 11.2 0" />
    </svg>
  )
}

function App(): React.JSX.Element {
  const [isExpanded, setIsExpanded] = useState(false)
  const [tabs, setTabs] = useState<TopBarsTab[]>([])
  const [activeTabId, setActiveTabId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    window.api.getTabs().then((data) => {
      if (cancelled) return

      setTabs(data)
      setActiveTabId(data[0]?.id ?? null)
    })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleToggle(): Promise<void> {
    const expanded = await window.api.togglePanel()
    setIsExpanded(expanded)
  }

  async function handleHide(): Promise<void> {
    const expanded = await window.api.hidePanel()
    setIsExpanded(expanded)
  }

  async function handleQuit(): Promise<void> {
    await window.api.quitApp()
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || !isExpanded) return

      window.api.togglePanel().then(setIsExpanded)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isExpanded])

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0] ?? null
  const classNamePanel = isExpanded ? 'topbars__panel--expanded' : ''

  return (
    <main className="topbars">
      <div className={`topbars__panel ${classNamePanel}`}>
        <PanelHandle isExpanded={isExpanded} onToggle={handleToggle} />

        <div className="topbars__body">
          <div className="topbars__sidebar">
            <nav className="topbars__tabs" aria-label="Разделы">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTab?.id

                return (
                  <button
                    key={tab.id}
                    className={`topbars__tab ${isActive ? 'topbars__tab--active' : ''}`}
                    onClick={() => setActiveTabId(tab.id)}
                    aria-pressed={isActive}
                    title={tab.name}
                  >
                    <TabIcon icon={tab.icon} />
                    <span>{tab.name}</span>
                  </button>
                )
              })}
            </nav>

            <button
              className="topbars__quit"
              onClick={handleQuit}
              title="Выйти из приложения"
              aria-label="Выйти из приложения"
            >
              <PowerIcon />
              <span>Выйти</span>
            </button>
          </div>

          <div className="topbars__content">
            {activeTab ? (
              activeTab.type === 'apps' ? (
                <Applications apps={activeTab.apps} />
              ) : (
                <Commands commands={activeTab.commands} />
              )
            ) : (
              <div className="topbars__empty-view">
                <div className="topbars__empty">
                  <span className="topbars__empty-title">Нет вкладок</span>
                  <span className="topbars__empty-hint">Добавьте их в apps.json</span>
                </div>
              </div>
            )}
          </div>

          <button
            className="topbars__close"
            onClick={handleHide}
            title="Скрыть панель"
            aria-label="Скрыть панель"
          >
            <CloseIcon />
          </button>
        </div>
      </div>
    </main>
  )
}

export default App
