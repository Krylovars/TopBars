import './PanelHandle.scss'

type PanelHandleProps = {
  isExpanded: boolean
  onToggle: () => void
}

export function PanelHandle({ isExpanded, onToggle }: PanelHandleProps): React.JSX.Element {
  return (
    <button
      className="topbars__handle"
      onClick={onToggle}
      aria-label={isExpanded ? 'Закрыть панель' : 'Открыть панель'}
      aria-expanded={isExpanded}
    >
      <span className="topbars__handle-line" />
    </button>
  )
}
