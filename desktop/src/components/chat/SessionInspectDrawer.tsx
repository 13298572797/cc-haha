import { useMemo } from 'react'
import { MarkdownRenderer } from '../markdown/MarkdownRenderer'
import { DiffViewer } from './DiffViewer'
import { TerminalChrome } from './TerminalChrome'
import { useTranslation } from '../../i18n'
import type { CLITask } from '../../types/cliTask'
import type { UIMessage } from '../../types/chat'

export type SessionInspectView = 'preview' | 'diff' | 'terminal' | 'tasks' | 'plan'

type Props = {
  view: SessionInspectView
  messages: UIMessage[]
  streamingText: string
  tasks: CLITask[]
  onClose: () => void
}

type DiffEntry = {
  id: string
  filePath: string
  oldString: string
  newString: string
  source: 'permission' | 'tool'
}

type TerminalEntry = {
  id: string
  command: string
  output: string
  isError: boolean
  title?: string
}

type TaskEntry = {
  id: string
  subject: string
  status: 'pending' | 'in_progress' | 'completed'
  activeForm?: string
  owner?: string
  source: 'live' | 'summary'
}

type PreviewEntry = {
  content: string
  source: 'assistant' | 'streaming' | 'user'
}

export function SessionInspectDrawer({ view, messages, streamingText, tasks, onClose }: Props) {
  const t = useTranslation()

  const previewEntry = useMemo(() => extractPreviewEntry(messages, streamingText), [messages, streamingText])
  const diffEntries = useMemo(() => extractDiffEntries(messages), [messages])
  const terminalEntries = useMemo(() => extractTerminalEntries(messages), [messages])
  const taskEntries = useMemo(() => extractTaskEntries(messages, tasks), [messages, tasks])
  const thinkingEntries = useMemo(
    () => messages.filter((message): message is Extract<UIMessage, { type: 'thinking' }> => message.type === 'thinking').reverse(),
    [messages],
  )

  const config: Record<SessionInspectView, { icon: string; title: string }> = {
    preview: { icon: 'play_arrow', title: t('chat.sessionPreview') },
    diff: { icon: 'difference', title: t('chat.sessionDiff') },
    terminal: { icon: 'terminal', title: t('chat.sessionTerminal') },
    tasks: { icon: 'checklist', title: t('chat.sessionTasks') },
    plan: { icon: 'format_list_bulleted', title: t('chat.sessionPlan') },
  }

  return (
    <aside className="flex h-full w-[360px] shrink-0 flex-col border-l border-[rgba(112,94,79,0.12)] bg-[rgba(251,249,244,0.94)]">
      <div className="flex items-center gap-2 border-b border-[rgba(112,94,79,0.12)] px-4 py-3">
        <span className="material-symbols-outlined text-[16px] text-[#7E7268]">{config[view].icon}</span>
        <h2 className="flex-1 text-[14px] font-semibold text-[#2F2823]">{config[view].title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('chat.inspectClose')}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#7E7268] transition-colors hover:bg-[rgba(246,242,236,0.88)] hover:text-[#2F2823]"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {view === 'preview' && (
          previewEntry ? (
            <div className="space-y-3">
              <PanelMetaLabel label={getPreviewSourceLabel(previewEntry.source, t)} />
              <div className="rounded-[18px] border border-[rgba(112,94,79,0.11)] bg-white px-4 py-3 shadow-[0_6px_20px_rgba(55,41,30,0.04)]">
                <MarkdownRenderer content={previewEntry.content} />
              </div>
            </div>
          ) : (
            <EmptyPanel message={t('chat.previewEmpty')} />
          )
        )}

        {view === 'diff' && (
          diffEntries.length > 0 ? (
            <div className="space-y-4">
              {diffEntries.map((entry) => (
                <section key={entry.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <PanelMetaLabel label={entry.source === 'permission' ? t('chat.diffSourcePermission') : t('chat.diffSourceTool')} />
                    <span className="truncate text-[11px] text-[#7B6F64]">{basename(entry.filePath)}</span>
                  </div>
                  <div className="overflow-hidden rounded-[18px] border border-[rgba(112,94,79,0.11)] bg-white shadow-[0_6px_20px_rgba(55,41,30,0.04)]">
                    <DiffViewer filePath={entry.filePath} oldString={entry.oldString} newString={entry.newString} />
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <EmptyPanel message={t('chat.diffEmpty')} />
          )
        )}

        {view === 'terminal' && (
          terminalEntries.length > 0 ? (
            <div className="space-y-4">
              {terminalEntries.map((entry) => (
                <section key={entry.id} className="space-y-2">
                  <PanelMetaLabel label={t('chat.sessionTerminal')} />
                  <TerminalChrome title={entry.title || basename(entry.command)}>
                    <div className="border-b border-[#343434] px-3 py-2 font-[var(--font-mono)] text-[11px] leading-[1.45] text-[#E0E0E0]">
                      <span className="text-[#28c840]">$</span> {entry.command}
                    </div>
                    <div className="max-h-[240px] overflow-y-auto px-3 py-3 font-[var(--font-mono)] text-[11px] leading-[1.5] text-[#D4D4D4] whitespace-pre-wrap break-words">
                      {entry.output || t('chat.noTerminalOutput')}
                    </div>
                  </TerminalChrome>
                </section>
              ))}
            </div>
          ) : (
            <EmptyPanel message={t('chat.terminalEmpty')} />
          )
        )}

        {view === 'tasks' && (
          taskEntries.length > 0 ? (
            <div className="space-y-3">
              {taskEntries.map((task) => (
                <div
                  key={task.id}
                  className="rounded-[18px] border border-[rgba(112,94,79,0.11)] bg-white px-4 py-3 shadow-[0_6px_20px_rgba(55,41,30,0.04)]"
                >
                  <div className="flex items-start gap-3">
                    <StatusIcon status={task.status} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-[#2F2823]">{task.subject}</span>
                        <PanelMetaLabel label={task.source === 'live' ? t('chat.taskLive') : t('chat.transcriptSummary')} />
                      </div>
                      {task.activeForm && (
                        <p className="mt-1 text-[11px] text-[#8D8176]">{task.activeForm}</p>
                      )}
                      {task.owner && (
                        <p className="mt-1 text-[11px] text-[#8D8176]">{task.owner}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyPanel message={t('chat.tasksEmpty')} />
          )
        )}

        {view === 'plan' && (
          thinkingEntries.length > 0 || taskEntries.length > 0 ? (
            <div className="space-y-4">
              {thinkingEntries.length > 0 && (
                <section className="space-y-3">
                  <PanelMetaLabel label={t('chat.planThinking')} />
                  {thinkingEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[18px] border border-[rgba(112,94,79,0.11)] bg-white px-4 py-3 shadow-[0_6px_20px_rgba(55,41,30,0.04)]"
                    >
                      <MarkdownRenderer content={entry.content} />
                    </div>
                  ))}
                </section>
              )}

              {taskEntries.length > 0 && (
                <section className="space-y-3">
                  <PanelMetaLabel label={t('chat.planTasks')} />
                  {taskEntries.map((task) => (
                    <div
                      key={`${task.source}-${task.id}`}
                      className="rounded-[18px] border border-[rgba(112,94,79,0.11)] bg-white px-4 py-3 shadow-[0_6px_20px_rgba(55,41,30,0.04)]"
                    >
                      <div className="flex items-start gap-3">
                        <StatusIcon status={task.status} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[#2F2823]">{task.subject}</p>
                          {task.activeForm && (
                            <p className="mt-1 text-[11px] text-[#8D8176]">{task.activeForm}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </section>
              )}
            </div>
          ) : (
            <EmptyPanel message={t('chat.planEmpty')} />
          )
        )}
      </div>
    </aside>
  )
}

function extractPreviewEntry(messages: UIMessage[], streamingText: string): PreviewEntry | null {
  if (streamingText.trim()) {
    return { content: streamingText.trim(), source: 'streaming' }
  }

  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]!
    if (message.type === 'assistant_text' && message.content.trim()) {
      return { content: message.content.trim(), source: 'assistant' }
    }
  }

  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]!
    if (message.type === 'user_text' && message.content.trim()) {
      return { content: message.content.trim(), source: 'user' }
    }
  }

  return null
}

function extractDiffEntries(messages: UIMessage[]): DiffEntry[] {
  return [...messages]
    .reverse()
    .flatMap((message) => {
      if (message.type !== 'tool_use' && message.type !== 'permission_request') return []

      const input = getInputRecord(message.input)
      const filePath = typeof input.file_path === 'string' ? input.file_path : 'file'
      const source = message.type === 'permission_request' ? 'permission' : 'tool'

      if (message.toolName === 'Edit' && typeof input.old_string === 'string' && typeof input.new_string === 'string') {
        return [{
          id: message.id,
          filePath,
          oldString: input.old_string,
          newString: input.new_string,
          source,
        }]
      }

      if (message.toolName === 'MultiEdit' && Array.isArray(input.edits)) {
        return input.edits.flatMap((edit, index) => {
          const record = getInputRecord(edit)
          if (typeof record.old_string !== 'string' || typeof record.new_string !== 'string') return []
          return [{
            id: `${message.id}-${index}`,
            filePath,
            oldString: record.old_string,
            newString: record.new_string,
            source,
          }]
        })
      }

      if (message.toolName === 'Write' && typeof input.content === 'string') {
        return [{
          id: message.id,
          filePath,
          oldString: '',
          newString: input.content,
          source,
        }]
      }

      const patchText = getPatchText(input)
      if (patchText) {
        return [{
          id: message.id,
          filePath,
          oldString: '',
          newString: patchText,
          source,
        }]
      }

      return []
    })
}

function getPatchText(input: Record<string, unknown>): string | null {
  for (const key of ['patch', 'diff', 'changes']) {
    const value = input[key]
    if (typeof value === 'string' && value.trim()) return value
  }
  return null
}

function extractTerminalEntries(messages: UIMessage[]): TerminalEntry[] {
  const resultMap = new Map<string, Extract<UIMessage, { type: 'tool_result' }>>()

  for (const message of messages) {
    if (message.type === 'tool_result') {
      resultMap.set(message.toolUseId, message)
    }
  }

  return [...messages]
    .reverse()
    .flatMap((message) => {
      if (message.type !== 'tool_use' || message.toolName !== 'Bash') return []
      const input = getInputRecord(message.input)
      if (typeof input.command !== 'string') return []

      const result = resultMap.get(message.toolUseId)
      return [{
        id: message.id,
        command: input.command,
        output: extractTextContent(result?.content),
        isError: result?.isError ?? false,
        title: typeof input.description === 'string' ? input.description : undefined,
      }]
    })
}

function extractTaskEntries(messages: UIMessage[], tasks: CLITask[]): TaskEntry[] {
  if (tasks.length > 0) {
    return tasks.map((task) => ({
      id: task.id,
      subject: task.subject,
      status: task.status,
      activeForm: task.activeForm,
      owner: task.owner,
      source: 'live' as const,
    }))
  }

  const summary = [...messages].reverse().find((message): message is Extract<UIMessage, { type: 'task_summary' }> => message.type === 'task_summary')
  if (!summary) return []

  return summary.tasks.map((task) => ({
    id: task.id,
    subject: task.subject,
    status: task.status,
    activeForm: task.activeForm,
    source: 'summary' as const,
  }))
}

function getInputRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === 'object' ? input as Record<string, unknown> : {}
}

function extractTextContent(content: unknown): string {
  if (typeof content === 'string') return content.trim()

  if (Array.isArray(content)) {
    return content
      .map((chunk) => {
        if (typeof chunk === 'string') return chunk
        if (chunk && typeof chunk === 'object' && 'text' in chunk && typeof chunk.text === 'string') {
          return chunk.text
        }
        return ''
      })
      .filter(Boolean)
      .join('\n')
      .trim()
  }

  if (content && typeof content === 'object') {
    return JSON.stringify(content, null, 2)
  }

  return ''
}

function getPreviewSourceLabel(
  source: PreviewEntry['source'],
  t: ReturnType<typeof useTranslation>,
) {
  if (source === 'assistant') return t('chat.previewSourceAssistant')
  if (source === 'streaming') return t('chat.previewSourceStreaming')
  return t('chat.previewSourceUser')
}

function basename(value: string) {
  const normalized = value.replace(/\\/g, '/').split('/').filter(Boolean)
  return normalized[normalized.length - 1] || value
}

function PanelMetaLabel({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-[rgba(246,242,236,0.88)] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#8D8176]">
      {label}
    </span>
  )
}

function EmptyPanel({ message }: { message: string }) {
  return (
    <div className="rounded-[18px] border border-dashed border-[rgba(112,94,79,0.16)] bg-[rgba(255,255,255,0.58)] px-4 py-6 text-center text-[13px] leading-[1.6] text-[#8D8176]">
      {message}
    </div>
  )
}

function StatusIcon({ status }: { status: TaskEntry['status'] }) {
  const icon = status === 'completed' ? 'check_circle' : status === 'in_progress' ? 'pending' : 'radio_button_unchecked'
  const color = status === 'completed' ? '#5B8C67' : status === 'in_progress' ? '#BC7B3B' : '#9A8F85'
  return (
    <span
      className="material-symbols-outlined mt-0.5 text-[16px]"
      style={{ color, fontVariationSettings: "'FILL' 1" }}
    >
      {icon}
    </span>
  )
}
