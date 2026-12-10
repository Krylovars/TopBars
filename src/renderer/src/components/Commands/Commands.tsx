import './Commands.scss'
import { useEffect, useRef, useState } from 'react'
import { CommandEditor, type CommandDraft } from '../CommandEditor/CommandEditor'

function CopyIcon(): React.JSX.Element {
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
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function EditIcon(): React.JSX.Element {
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
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  )
}

function CheckIcon(): React.JSX.Element {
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
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

type CommandsProps = {
  commands: TopBarsCommand[]
}

type EditingState = {
  key: string
  command: TopBarsCommand
}

function isEditableCommand(item: TopBarsCommand): boolean {
  return item.editable === true || (item.fields?.length ?? 0) > 0
}

export function Commands({ commands }: CommandsProps): React.JSX.Element {
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [drafts, setDrafts] = useState<Record<string, CommandDraft>>({})
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  function markCopied(key: string): void {
    setCopiedKey(key)

    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopiedKey(null), 1200)
  }

  async function handleCopy(key: string, command: string): Promise<void> {
    const ok = await window.api.copyText(command)
    if (ok) markCopied(key)
  }

  function openEditor(key: string, command: TopBarsCommand): void {
    setEditing((current) => (current?.key === key ? null : { key, command }))
  }

  function updateDraft(key: string, patch: Partial<CommandDraft>): void {
    setDrafts((current) => ({
      ...current,
      [key]: { ...(current[key] ?? {}), ...patch }
    }))
  }

  if (commands.length === 0) {
    return (
      <div className="topbars__commands topbars__commands--empty">
        <div className="topbars__empty">
          <span className="topbars__empty-title">Нет команд</span>
          <span className="topbars__empty-hint">Добавьте их в apps.json</span>
        </div>
      </div>
    )
  }

  return (
    <div className="topbars__commands">
      <div className="topbars__command-list">
        {commands.map((item, index) => {
          const key = String(index)
          const isCopied = copiedKey === key
          const isEditable = isEditableCommand(item)

          function activate(): void {
            if (isEditable) {
              openEditor(key, item)
              return
            }

            void handleCopy(key, item.command)
          }

          return (
            <div
              className={`topbars__command ${isEditable ? 'topbars__command--editable' : ''}`}
              key={key}
            >
              <button
                type="button"
                className="topbars__command-text"
                onClick={activate}
                title={isEditable ? 'Заполнить и скопировать' : item.command}
              >
                <span className="topbars__command-name">{item.name}</span>
                <code className="topbars__command-code">{item.command}</code>
              </button>

              <button
                type="button"
                className={`topbars__command-copy ${
                  isCopied ? 'topbars__command-copy--copied' : ''
                }`}
                onClick={activate}
                title={
                  isCopied ? 'Скопировано' : isEditable ? 'Заполнить и скопировать' : 'Скопировать'
                }
                aria-label={
                  isCopied
                    ? 'Скопировано'
                    : isEditable
                      ? 'Заполнить и скопировать команду'
                      : 'Скопировать команду'
                }
              >
                {isCopied ? <CheckIcon /> : isEditable ? <EditIcon /> : <CopyIcon />}
              </button>
            </div>
          )
        })}
      </div>

      {editing ? (
        <CommandEditor
          key={editing.key}
          command={editing.command}
          draft={drafts[editing.key]}
          onDraftChange={(patch) => updateDraft(editing.key, patch)}
          onClose={() => setEditing(null)}
          onCopied={() => markCopied(editing.key)}
        />
      ) : null}
    </div>
  )
}
