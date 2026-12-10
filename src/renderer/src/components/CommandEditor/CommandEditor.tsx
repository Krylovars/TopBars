import { useEffect, useMemo, useRef, useState } from 'react'
import './CommandEditor.scss'

export type CommandDraft = {
  values?: Record<string, string>
  fullCommand?: string
}

type CommandEditorProps = {
  command: TopBarsCommand
  draft?: CommandDraft
  onDraftChange: (patch: Partial<CommandDraft>) => void
  onClose: () => void
  onCopied: () => void
}

const PLACEHOLDER_PATTERN = /\{\{\s*([^{}]+?)\s*\}\}/g

function getTemplateKeys(template: string): string[] {
  const keys: string[] = []

  for (const match of template.matchAll(PLACEHOLDER_PATTERN)) {
    const key = match[1].trim()
    if (key && !keys.includes(key)) keys.push(key)
  }

  return keys
}

function buildFields(command: TopBarsCommand): TopBarsCommandField[] {
  const fields = [...(command.fields ?? [])]

  for (const key of getTemplateKeys(command.command)) {
    if (!fields.some((field) => field.key === key)) {
      fields.push({ key, label: key })
    }
  }

  return fields
}

function resolveTemplate(template: string, values: Record<string, string>): string {
  return template.replace(PLACEHOLDER_PATTERN, (_match, rawKey: string) => {
    const key = rawKey.trim()
    return values[key] ?? ''
  })
}

export function CommandEditor({
  command,
  draft,
  onDraftChange,
  onClose,
  onCopied
}: CommandEditorProps): React.JSX.Element {
  const fields = useMemo(() => buildFields(command), [command])
  const isTemplate = fields.length > 0

  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'copied'>('idle')
  const copyTimer = useRef<number | null>(null)
  const firstInputRef = useRef<HTMLInputElement>(null)
  const fullCommandRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    firstInputRef.current?.focus()
    fullCommandRef.current?.focus()
  }, [])

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    }
  }, [])

  const values = draft?.values ?? {}
  const fullCommand = draft?.fullCommand ?? command.command

  const fieldValues = Object.fromEntries(
    fields.map((field) => [field.key, values[field.key] ?? field.default ?? ''])
  )

  const resolvedCommand = isTemplate ? resolveTemplate(command.command, fieldValues) : fullCommand

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (copyState === 'copying') return

    setCopyState('copying')
    const ok = await window.api.copyText(resolvedCommand)

    if (!ok) {
      setCopyState('idle')
      return
    }

    setCopyState('copied')
    onCopied()

    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopyState('idle'), 1200)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLFormElement>): void {
    if (event.key !== 'Escape') return

    // Не даём Esc свернуть всю панель, пока открыт редактор.
    event.stopPropagation()
    onClose()
  }

  function setFieldValue(key: string, value: string): void {
    onDraftChange({ values: { ...values, [key]: value } })
  }

  return (
    <form
      className="topbars__editor"
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      aria-label={`Редактирование команды ${command.name}`}
    >
      <div className="topbars__editor-head">
        <span className="topbars__editor-title">{command.name}</span>
        <button
          type="button"
          className="topbars__editor-close"
          onClick={onClose}
          title="Закрыть"
          aria-label="Закрыть"
        >
          ×
        </button>
      </div>

      <div className="topbars__editor-body">
        {isTemplate ? (
          fields.map((field, index) => (
            <label className="topbars__editor-field" key={field.key}>
              <span className="topbars__editor-label">{field.label || field.key}</span>
              <input
                ref={index === 0 ? firstInputRef : undefined}
                className="topbars__editor-input"
                type="text"
                value={fieldValues[field.key] ?? ''}
                placeholder={field.placeholder ?? ''}
                onChange={(event) => setFieldValue(field.key, event.target.value)}
              />
            </label>
          ))
        ) : (
          <label className="topbars__editor-field">
            <span className="topbars__editor-label">Команда</span>
            <textarea
              ref={fullCommandRef}
              className="topbars__editor-input topbars__editor-textarea"
              value={fullCommand}
              rows={3}
              spellCheck={false}
              onChange={(event) => onDraftChange({ fullCommand: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
            />
          </label>
        )}

        {isTemplate ? (
          <div className="topbars__editor-preview">
            <span className="topbars__editor-preview-label">Итоговая команда</span>
            <code className="topbars__editor-preview-code">
              {resolvedCommand || 'Заполните поля выше'}
            </code>
          </div>
        ) : null}
      </div>

      <div className="topbars__editor-actions">
        <button type="button" className="topbars__editor-button" onClick={onClose}>
          Закрыть
        </button>
        <button
          type="submit"
          className={`topbars__editor-button topbars__editor-button--primary ${
            copyState === 'copied' ? 'topbars__editor-button--copied' : ''
          }`}
          disabled={copyState === 'copying'}
        >
          {copyState === 'copying'
            ? 'Копирование…'
            : copyState === 'copied'
              ? 'Скопировано'
              : 'Скопировать'}
        </button>
      </div>
    </form>
  )
}
