import { useMemo, useState } from 'react'
import { CodeViewer } from './CodeViewer'
import { DiffViewer } from './DiffViewer'
import { TerminalChrome } from './TerminalChrome'
import { CopyButton } from '../shared/CopyButton'
import { useTranslation } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import { InlineImageGallery } from './InlineImageGallery'
import type { AgentTaskNotification } from '../../types/chat'

type Props = {
  toolName: string
  input: unknown
  result?: { content: unknown; isError: boolean } | null
  agentTaskNotification?: AgentTaskNotification
  compact?: boolean
}

const TOOL_ICONS: Record<string, string> = {
  Bash: 'terminal',
  Read: 'description',
  Write: 'edit_document',
  Edit: 'edit_note',
  MultiEdit: 'edit_note',
  Glob: 'search',
  Grep: 'find_in_page',
  Agent: 'smart_toy',
  WebSearch: 'travel_explore',
  WebFetch: 'cloud_download',
  NotebookEdit: 'note',
  Skill: 'auto_awesome',
}

export function ToolCallBlock({ toolName, input, result, compact = false }: Props) {
  const [expanded, setExpanded] = useState(false)
  const t = useTranslation()
  const obj = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const icon = TOOL_ICONS[toolName] || 'build'
  const filePath = typeof obj.file_path === 'string' ? obj.file_path : ''
  const summary = getToolSummary(toolName, obj, t)
  const outputSummary = getToolResultSummary(toolName, result?.content, t)
  const fileName = filePath ? filePath.split(/[\\/]/).pop() || filePath : ''

  const preview = useMemo(() => renderPreview(toolName, obj, result, t), [obj, result, toolName, t])
  const details = useMemo(() => renderDetails(toolName, obj, t), [obj, toolName, t])
  const collapsed = getCollapsedToolLabel(toolName, obj, fileName, summary, t)
  const expandable = Boolean(preview || details)

  if (!expanded) {
    return (
      <div className={compact ? 'mb-0' : 'mb-2'}>
        <button
          type="button"
          onClick={() => {
            if (expandable) {
              setExpanded(true)
            }
          }}
          className={`group/tool inline-flex max-w-full items-center gap-1 rounded-[6px] px-1 py-0.5 text-left text-[13px] leading-5 text-[#7D7268] transition-colors ${
            expandable ? 'hover:bg-[#F3EEE7] hover:text-[#4B423A]' : 'cursor-default'
          }`}
        >
          <span className="truncate">{collapsed.label}</span>
          {collapsed.additions !== undefined && (
            <span className="shrink-0 text-[12px] font-medium text-[#228B46]">+{collapsed.additions}</span>
          )}
          {collapsed.deletions !== undefined && collapsed.deletions > 0 && (
            <span className="shrink-0 text-[12px] font-medium text-[#B84A55]">-{collapsed.deletions}</span>
          )}
          {outputSummary && (
            <span className="shrink-0 text-[12px] text-[#A0968C]">{outputSummary}</span>
          )}
          {result?.isError && (
            <span className="material-symbols-outlined shrink-0 text-[14px] text-[var(--color-error)]">error</span>
          )}
          <span className="material-symbols-outlined shrink-0 text-[14px] text-[#A0968C]">
            {expandable ? 'chevron_right' : 'keyboard_arrow_right'}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className={`overflow-hidden rounded-lg border border-[var(--color-border)]/50 bg-[var(--color-surface-container-lowest)] ${
      compact ? 'mb-0' : 'mb-2 ml-10'
    }`}>
      <button
        type="button"
        onClick={() => {
          if (expandable) {
            setExpanded((value) => !value)
          }
        }}
        className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-hover)]/50"
      >
        <span className="material-symbols-outlined text-[14px] text-[var(--color-outline)]">{icon}</span>
        <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
          {toolName}
        </span>
        {filePath ? (
          <span className="min-w-0 flex-1 truncate font-[var(--font-mono)] text-[11px] text-[var(--color-text-tertiary)]">
            {filePath.split('/').pop()}
          </span>
        ) : summary ? (
          <span className="min-w-0 flex-1 truncate font-[var(--font-mono)] text-[11px] text-[var(--color-text-tertiary)]">
            {summary}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        {result && outputSummary && (
          <span className="shrink-0 text-[10px] text-[var(--color-outline)]">
            {outputSummary}
          </span>
        )}
        {result?.isError && (
          <span className="material-symbols-outlined shrink-0 text-[14px] text-[var(--color-error)]">error</span>
        )}
        {expandable && (
          <span className="material-symbols-outlined text-[14px] text-[var(--color-outline)]">
            {expanded ? 'expand_less' : 'expand_more'}
          </span>
        )}
      </button>

      {expanded && (
        <div className="space-y-2.5 border-t border-[var(--color-border)]/60 px-3 py-3">
          {preview}
          {details}
        </div>
      )}
    </div>
  )
}

function renderPreview(
  toolName: string,
  obj: Record<string, unknown>,
  result?: { content: unknown; isError: boolean } | null,
  t?: (key: TranslationKey, params?: Record<string, string | number>) => string,
) {
  const filePath = typeof obj.file_path === 'string' ? obj.file_path : 'file'

  if (toolName === 'Edit' && typeof obj.old_string === 'string' && typeof obj.new_string === 'string') {
    return <DiffViewer filePath={filePath} oldString={obj.old_string} newString={obj.new_string} />
  }

  if (toolName === 'Write' && typeof obj.content === 'string') {
    return <DiffViewer filePath={filePath} oldString="" newString={obj.content} />
  }

  if (toolName === 'MultiEdit') {
    const edits = getMultiEditEntries(obj)
    if (edits.length > 0) {
      return (
        <div className="space-y-3">
          {edits.map((edit, index) => (
            <DiffViewer
              key={`${filePath}-${index}`}
              filePath={filePath}
              oldString={edit.oldString}
              newString={edit.newString}
            />
          ))}
        </div>
      )
    }
  }

  if (toolName === 'Bash' && typeof obj.command === 'string') {
    const output = extractTextContent(result?.content)
    return (
      <TerminalChrome title={typeof obj.description === 'string' ? obj.description : filePath}>
        <div className="px-3 py-2.5 font-[var(--font-mono)] text-[11px] leading-[1.3] text-[#d8d8d8]">
          <span className="text-[#28c840]">$</span> {obj.command}
        </div>
        {output && (
          <div className={`max-h-[220px] overflow-y-auto border-t border-[#343434] px-3 py-2.5 font-[var(--font-mono)] text-[11px] leading-[1.45] whitespace-pre-wrap break-words ${
            result?.isError ? 'text-[#ffb4ab]' : 'text-[#D4D4D4]'
          }`}>
            {output}
          </div>
        )}
      </TerminalChrome>
    )
  }

  if (result) {
    const text = extractTextContent(result.content)
    if (text) {
      return (
        <>
          <InlineImageGallery text={text} />
          <div className={`overflow-hidden rounded-lg border ${
            result.isError
              ? 'border-[var(--color-error)]/20 bg-[var(--color-error-container)]/60'
              : 'border-[var(--color-border)] bg-[var(--color-surface)]'
          }`}>
            <div className="flex items-center justify-between border-b border-[var(--color-border)]/60 px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-[var(--color-outline)]">
              <span>{result.isError ? t?.('tool.errorOutput') ?? 'Error Output' : t?.('tool.toolOutput') ?? 'Tool Output'}</span>
              <CopyButton
                text={text}
                className="rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] normal-case tracking-normal text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-text-primary)]"
              />
            </div>
            <CodeViewer code={text} language="plaintext" maxLines={18} />
          </div>
        </>
      )
    }
  }

  return null
}

function renderDetails(toolName: string, obj: Record<string, unknown>, t?: (key: TranslationKey, params?: Record<string, string | number>) => string) {
  if (toolName === 'Edit' || toolName === 'Write' || toolName === 'MultiEdit') {
    return null
  }

  if (toolName === 'Bash') {
    return null
  }

  const text = JSON.stringify(obj, null, 2)
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-[var(--color-outline)]">
        <span>{t?.('tool.toolInput') ?? 'Tool Input'}</span>
        <CopyButton
          text={text}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 text-[10px] normal-case tracking-normal text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-text-primary)]"
        />
      </div>
      <CodeViewer code={text} language="json" maxLines={18} />
    </div>
  )
}

function getCollapsedToolLabel(
  toolName: string,
  obj: Record<string, unknown>,
  fileName: string,
  summary: string,
  t?: (key: TranslationKey, params?: Record<string, string | number>) => string,
): { label: string; additions?: number; deletions?: number } {
  if (toolName === 'Edit') {
    const stats = getEditStats(obj)
    return {
      label: `${t?.('tool.editedFile') ?? 'Edited'} ${fileName || 'file'}`,
      additions: stats.additions,
      deletions: stats.deletions,
    }
  }

  if (toolName === 'Write') {
    const stats = getWriteStats(obj)
    return {
      label: `${t?.('tool.wroteFile') ?? 'Wrote'} ${fileName || 'file'}`,
      additions: stats.additions,
      deletions: 0,
    }
  }

  if (toolName === 'MultiEdit') {
    const stats = getMultiEditStats(obj)
    return {
      label: `${t?.('tool.editedFile') ?? 'Edited'} ${fileName || 'file'}`,
      additions: stats.additions,
      deletions: stats.deletions,
    }
  }

  if (toolName === 'Bash') {
    const commandName = typeof obj.description === 'string' && obj.description.trim()
      ? obj.description.trim()
      : summarizeCommand(typeof obj.command === 'string' ? obj.command : '')
    return { label: `${t?.('tool.runningCommand') ?? 'Running'} ${commandName || 'command'}` }
  }

  if (toolName === 'Read') {
    return { label: `${t?.('tool.readFile') ?? 'Read'} ${fileName || summary || 'file'}` }
  }

  if (toolName === 'Grep' || toolName === 'Glob') {
    return { label: `${t?.('tool.searchedCode') ?? 'Searched code'} ${summary ? ` ${summary}` : ''}` }
  }

  return { label: [toolName, fileName || summary].filter(Boolean).join(' ') || toolName }
}

function getEditStats(obj: Record<string, unknown>): { additions: number; deletions: number } {
  const oldString = typeof obj.old_string === 'string' ? obj.old_string : ''
  const newString = typeof obj.new_string === 'string' ? obj.new_string : ''
  const oldLines = oldString.split('\n')
  const newLines = newString.split('\n')
  return {
    additions: newLines.filter((line, index) => line !== (oldLines[index] ?? null)).length,
    deletions: oldLines.filter((line, index) => line !== (newLines[index] ?? null)).length,
  }
}

function getWriteStats(obj: Record<string, unknown>): { additions: number } {
  const content = typeof obj.content === 'string' ? obj.content : ''
  return { additions: content ? content.split('\n').length : 0 }
}

function summarizeCommand(command: string): string {
  const compact = command.replace(/\s+/g, ' ').trim()
  if (!compact) return ''
  return compact.length > 42 ? `${compact.slice(0, 42)}...` : compact
}

function getToolResultSummary(toolName: string, content: unknown, t?: (key: TranslationKey, params?: Record<string, string | number>) => string): string {
  if (toolName === 'Bash') return ''

  const text = extractTextContent(content)
  if (!text) return ''

  const lineCount = text.split('\n').length
  if (lineCount > 1) {
    return t?.('tool.linesOutput', { count: lineCount }) ?? `${lineCount} lines output`
  }

  const compact = text.replace(/\s+/g, ' ').trim()
  if (!compact) return ''
  if (compact.length <= 36) return compact
  return `${compact.slice(0, 36)}…`
}

function getToolSummary(toolName: string, obj: Record<string, unknown>, t?: (key: TranslationKey, params?: Record<string, string | number>) => string): string {
  switch (toolName) {
    case 'Bash':
      return typeof obj.command === 'string' ? obj.command : ''
    case 'Read':
      return t?.('tool.readFileContents') ?? 'Read file contents'
    case 'Write':
      return typeof obj.content === 'string'
        ? (t?.('tool.linesCreated', { count: obj.content.split('\n').length }) ?? `${obj.content.split('\n').length} lines created`)
        : (t?.('tool.createFile') ?? 'Create file')
    case 'Edit':
      return typeof obj.old_string === 'string' && typeof obj.new_string === 'string'
        ? changedLineSummary(obj.old_string, obj.new_string, t)
        : (t?.('tool.updateFileContents') ?? 'Update file contents')
    case 'MultiEdit': {
      const stats = getMultiEditStats(obj)
      return t?.('tool.linesChanged', { count: stats.changed }) ?? `${stats.changed} lines changed`
    }
    case 'Glob':
      return typeof obj.pattern === 'string' ? obj.pattern : ''
    case 'Grep':
      return typeof obj.pattern === 'string' ? obj.pattern : ''
    case 'Agent':
      return typeof obj.description === 'string' ? obj.description : ''
    default:
      return ''
  }
}

function getMultiEditEntries(obj: Record<string, unknown>): Array<{ oldString: string; newString: string }> {
  if (!Array.isArray(obj.edits)) return []

  return obj.edits.flatMap((edit) => {
    if (!edit || typeof edit !== 'object') return []
    const record = edit as Record<string, unknown>
    if (typeof record.old_string !== 'string' || typeof record.new_string !== 'string') return []
    return [{ oldString: record.old_string, newString: record.new_string }]
  })
}

function getMultiEditStats(obj: Record<string, unknown>): { additions: number; deletions: number; changed: number } {
  return getMultiEditEntries(obj).reduce((totals, edit) => {
    const stats = getEditStats({ old_string: edit.oldString, new_string: edit.newString })
    return {
      additions: totals.additions + stats.additions,
      deletions: totals.deletions + stats.deletions,
      changed: totals.changed + Math.max(stats.additions, stats.deletions),
    }
  }, { additions: 0, deletions: 0, changed: 0 })
}

function extractTextContent(content: unknown): string | null {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((chunk: any) => (typeof chunk === 'string' ? chunk : chunk?.text || ''))
      .filter(Boolean)
      .join('\n')
  }
  if (content && typeof content === 'object') {
    return JSON.stringify(content, null, 2)
  }
  return null
}

function changedLineSummary(oldString: string, newString: string, t?: (key: TranslationKey, params?: Record<string, string | number>) => string): string {
  const oldLines = oldString.split('\n')
  const newLines = newString.split('\n')
  let changed = 0
  const max = Math.max(oldLines.length, newLines.length)

  for (let index = 0; index < max; index += 1) {
    if ((oldLines[index] ?? '') !== (newLines[index] ?? '')) {
      changed += 1
    }
  }

  return t?.('tool.linesChanged', { count: changed }) ?? `${changed} lines changed`
}
