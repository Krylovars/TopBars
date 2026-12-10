import './Applications.scss'

type ApplicationsProps = {
  apps: TopBarsApp[]
}

export function Applications({ apps }: ApplicationsProps): React.JSX.Element {
  const isEmpty = apps.length === 0

  return (
    <div className={`topbars__applications ${isEmpty ? 'topbars__applications--empty' : ''}`}>
      {isEmpty ? (
        <div className="topbars__empty">
          <span className="topbars__empty-title">Нет приложений</span>
          <span className="topbars__empty-hint">Добавьте их в apps.json</span>
        </div>
      ) : (
        apps.map((app) => (
          <button
            key={app.id}
            className="topbars__app"
            onClick={() => window.api.launchApp(app.id)}
            title={app.name}
          >
            <span className="topbars__app-icon">
              <img src={app.icon} alt="" draggable={false} />
            </span>
            <span className="topbars__app-name">{app.name}</span>
          </button>
        ))
      )}
    </div>
  )
}
