import { useChatStore } from '../../stores/chatStore'
import { useTabStore } from '../../stores/tabStore'
import { useTranslation } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import { DiffViewer } from './DiffViewer'

type Props = {
  requestId: string
  toolName: string
  input: unknown
  description?: string
}

/**
 * Extract human-readable detail lines from tool input.
 */
function extractToolDetails(toolName: string, input: unknown, t: (key: TranslationKey, params?: Record<string, string | number>) => string): { primary: string; secondary?: string } {
  const obj = (input && typeof input === 'object') ? input as Record<string, unknown> : {}

  switch (toolName) {
    case 'Bash': {
      const cmd = typeof obj.command === 'string' ? obj.command : ''
      return { primary: cmd }
    }
    case 'Edit': {
      const filePath = typeof obj.file_path === 'string' ? obj.file_path : ''
      return { primary: filePath, secondary: obj.old_string ? t('permission.replacingContent') : undefined }
    }
    case 'Write': {
      const filePath = typeof obj.file_path === 'string' ? obj.file_path : ''
      return { primary: filePath }
    }
    case 'Read': {
      const filePath = typeof obj.file_path === 'string' ? obj.file_path : ''
      return { primary: filePath }
    }
    case 'Glob':
      return { primary: typeof obj.pattern === 'string' ? obj.pattern : '' }
    case 'Grep':
      return { primary: typeof obj.pattern === 'string' ? obj.pattern : '' }
    case 'Agent':
      return { primary: typeof obj.description === 'string' ? obj.description : '' }
    case 'WebSearch':
      return { primary: typeof obj.query === 'string' ? obj.query : '' }
    case 'WebFetch':
      return { primary: typeof obj.url === 'string' ? obj.url : '' }
    default:
      return { primary: typeof input === 'string' ? input : JSON.stringify(input, null, 2) }
  }
}

function getPermissionTitle(toolName: string, input: unknown, t: (key: TranslationKey, params?: Record<string, string | number>) => string) {
  const obj = (input && typeof input === 'object') ? input as Record<string, unknown> : {}
  const filePath = typeof obj.file_path === 'string' ? obj.file_path : ''
  const fileName = filePath ? filePath.split('/').pop() || filePath : ''

  switch (toolName) {
    case 'Edit':
    case 'Write':
      return fileName ? t('permission.allowEditFile', { toolName, fileName }) : t('permission.allowEditFileGeneric', { toolName: toolName.toLowerCase() })
    case 'Bash': {
      const commandLabel = typeof obj.description === 'string' ? obj.description.trim() : ''
      if (commandLabel) return t('permission.allowBashNamed', { name: commandLabel })
      return t('permission.allowBash')
    }
    default:
      return t('permission.allowTool', { toolName })
  }
}

function getPreviewText(toolName: string, input: unknown, detailsPrimary: string) {
  if (detailsPrimary) return detailsPrimary
  if (typeof input === 'string') return input
  if (toolName) return JSON.stringify(input, null, 2)
  return ''
}

function renderPermissionPreview(toolName: string, input: unknown) {
  const obj = (input && typeof input === 'object') ? input as Record<string, unknown> : {}
  const filePath = typeof obj.file_path === 'string' ? obj.file_path : 'file'

  if (toolName === 'Edit' && typeof obj.old_string === 'string' && typeof obj.new_string === 'string') {
    return <DiffViewer filePath={filePath} oldString={obj.old_string} newString={obj.new_string} />
  }

  if (toolName === 'Write' && typeof obj.content === 'string') {
    return <DiffViewer filePath={filePath} oldString="" newString={obj.content} />
  }

  if (toolName === 'Bash' && typeof obj.command === 'string') {
    return null
  }

  return null
}

export function PermissionDialog({ requestId, toolName, input, description }: Props) {
  const { respondToPermission } = useChatStore()
  const activeTabId = useTabStore((s) => s.activeTabId)
  const pendingPermission = useChatStore((s) => activeTabId ? s.sessions[activeTabId]?.pendingPermission : undefined)
  const t = useTranslation()
  const isPending = pendingPermission?.requestId === requestId

  const details = extractToolDetails(toolName, input, t)
  const preview = renderPermissionPreview(toolName, input)
  const title = getPermissionTitle(toolName, input, t)
  const previewText = getPreviewText(toolName, input, details.primary)

  if (!isPending) return null

  return (
    <div className="mb-4 rounded-[14px] border border-[#E6E0D8] bg-white px-3 py-3 shadow-[0_10px_34px_rgba(31,29,26,0.06)]">
      <div className="px-0.5">
        <h3 className="text-[14px] font-semibold leading-5 text-[#211F1B]">
          {title}
        </h3>
      </div>

      <div className="mt-3">
        {preview ? (
          <div className="space-y-2">
            {details.primary && toolName !== 'Bash' ? (
              <div className="flex items-center gap-2 rounded-[9px] bg-[#F3F2EE] px-3 py-2 text-xs font-[var(--font-mono)] text-[#6B625D]">
                <span className="material-symbols-outlined text-[14px] text-[var(--color-outline)] flex-shrink-0">
                  folder_open
                </span>
                <span className="truncate">{details.primary}</span>
              </div>
            ) : null}
            {preview}
          </div>
        ) : previewText ? (
          <pre className="max-h-[150px] overflow-auto rounded-[9px] bg-[#F3F2EE] px-3 py-2.5 font-[var(--font-mono)] text-[12px] leading-[1.45] text-[#4B4440] whitespace-pre-wrap break-words">
            {previewText}
          </pre>
        ) : null}

        {(description || details.secondary) && (
          <p className="mt-2 text-[12px] leading-5 text-[#6F6761]">
            {description || details.secondary}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => activeTabId && respondToPermission(activeTabId, requestId, false)}
          className="h-7 rounded-[7px] border border-[#E3DED7] bg-[#F7F6F2] px-2.5 text-[12px] font-medium text-[#605852] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-colors hover:bg-[#EFEEEA]"
        >
          {t('permission.denyEsc')}
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => activeTabId && respondToPermission(activeTabId, requestId, true)}
          className="h-7 rounded-[7px] border border-[#E3DED7] bg-[#F7F6F2] px-2.5 text-[12px] font-medium text-[#403A35] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-colors hover:bg-[#EFEEEA]"
        >
          {t('permission.allowOnce')}
        </button>
        <button
          type="button"
          onClick={() => activeTabId && respondToPermission(activeTabId, requestId, true, 'always')}
          className="h-7 rounded-[7px] bg-[#1F1D1A] px-2.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#34302B]"
        >
          {t('permission.alwaysAllow')}
        </button>
      </div>
    </div>
  )
}
