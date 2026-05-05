import { useState, useRef, useEffect } from 'react'
import DOMPurify from 'dompurify'
import { createPortal } from 'react-dom'
import { useSettingsStore } from '../../stores/settingsStore'
import { useChatStore } from '../../stores/chatStore'
import { useSessionStore } from '../../stores/sessionStore'
import { useTabStore } from '../../stores/tabStore'
import { useTranslation } from '../../i18n'
import type { PermissionMode } from '../../types/settings'

const MODE_ICONS: Record<PermissionMode, string> = {
  'read-only': 'visibility',
  'workspace-write': 'edit_note',
  'danger-full-access': 'gavel',
  prompt: 'verified_user',
  allow: 'lock_open',
  default: 'verified_user',
  acceptEdits: 'bolt',
  plan: 'architecture',
  bypassPermissions: 'gavel',
  dontAsk: 'gavel',
}

type Props = {
  workDir?: string
  /** Controlled mode: override current value */
  value?: PermissionMode
  /** Controlled mode: called on change instead of updating global store */
  onChange?: (mode: PermissionMode) => void
}

function requiresDangerConfirmation(mode: PermissionMode): boolean {
  return mode === 'danger-full-access' || mode === 'allow' || mode === 'bypassPermissions' || mode === 'dontAsk'
}

function resolveClaudeMode(mode: PermissionMode): 'prompt' | 'workspace-write' | 'read-only' | 'danger-full-access' | 'allow' {
  if (mode === 'default' || mode === 'prompt') return 'prompt'
  if (mode === 'acceptEdits' || mode === 'workspace-write') return 'workspace-write'
  if (mode === 'plan' || mode === 'read-only') return 'read-only'
  if (mode === 'allow' || mode === 'dontAsk') return 'allow'
  return 'danger-full-access'
}

export function PermissionModeSelector({ workDir: workDirProp, value, onChange }: Props = {}) {
  const t = useTranslation()
  const { permissionMode: storeMode, setPermissionMode } = useSettingsStore()
  const setSessionPermissionMode = useChatStore((s) => s.setSessionPermissionMode)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const sessions = useSessionStore((s) => s.sessions)
  const activeSessionId = useSessionStore((s) => s.activeSessionId)
  const [open, setOpen] = useState(false)
  const [pendingDangerMode, setPendingDangerMode] = useState<PermissionMode | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const isControlled = value !== undefined
  const currentMode = isControlled ? value : storeMode
  const selectedClaudeMode = resolveClaudeMode(currentMode)

  const compactPermissionItems: Array<{
    value: 'prompt' | 'workspace-write' | 'read-only'
    label: string
    shortcut: string
  }> = [
    { value: 'prompt', label: t('permMode.askPermissions'), shortcut: '1' },
    { value: 'workspace-write', label: t('permMode.acceptEditsMenu'), shortcut: '2' },
    { value: 'read-only', label: t('permMode.planMode'), shortcut: '3' },
  ]

  const advancedPermissionItems = [
    { value: 'danger-full-access', label: t('permMode.bypassMenu'), hint: t('permMode.enableInSettings') },
    { value: 'allow', label: t('permMode.autoModeMenu'), hint: t('permMode.enableInSettings') },
  ] as const

  const MODE_LABELS: Record<PermissionMode, string> = {
    'read-only': t('permMode.label.readOnly'),
    'workspace-write': t('permMode.label.workspaceWrite'),
    'danger-full-access': t('permMode.label.dangerFullAccess'),
    prompt: t('permMode.label.prompt'),
    allow: t('permMode.label.allow'),
    default: t('permMode.label.default'),
    acceptEdits: t('permMode.label.acceptEdits'),
    plan: t('permMode.label.plan'),
    bypassPermissions: t('permMode.label.bypassPermissions'),
    dontAsk: t('permMode.label.dontAsk'),
  }

  const TRIGGER_LABELS: Record<typeof selectedClaudeMode, string> = {
    prompt: t('permMode.askPermissions'),
    'workspace-write': t('permMode.acceptEditsMenu'),
    'read-only': t('permMode.planMode'),
    'danger-full-access': t('permMode.bypassMenu'),
    allow: t('permMode.autoModeMenu'),
  }

  const activeSession = sessions.find((s) => s.id === activeSessionId)
  const workDir = workDirProp || activeSession?.workDir || '~'

  const applyMode = (mode: PermissionMode) => {
    if (isControlled) {
      onChange?.(mode)
    } else {
      void setPermissionMode(mode)
      if (activeTabId) setSessionPermissionMode(activeTabId, mode)
    }
  }

  useEffect(() => {
    if (!open) return
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex h-6 items-center gap-1 rounded-[6px] bg-transparent px-1.5 text-[12px] font-medium text-[#6F665D] transition-colors hover:bg-[#F0ECE6]"
      >
        <span className="material-symbols-outlined text-[13px]">{MODE_ICONS[currentMode]}</span>
        <span>{TRIGGER_LABELS[selectedClaudeMode] ?? MODE_LABELS[currentMode]}</span>
        <span className="material-symbols-outlined text-[12px] text-[#9B9188]">expand_more</span>
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-2 w-[276px] overflow-hidden rounded-[16px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] py-2 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
          <div className="flex items-center justify-between px-4 pb-1.5 pt-1">
            <span className="text-[12px] text-[#8A7E73]">{t('permMode.menuTitle')}</span>
            <div className="flex items-center gap-1">
              {['⇧', 'Ctrl', 'M'].map((chip) => (
                <span
                  key={chip}
                  className="rounded-[5px] border border-[rgba(117,98,82,0.12)] bg-[rgba(246,242,236,0.92)] px-1.5 py-[1px] text-[10px] leading-none text-[#8C8074]"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-0.5 px-2 pb-1">
            {compactPermissionItems.map((item) => {
              const isSelected = selectedClaudeMode === item.value
              return (
                <button
                  key={item.value}
                  onClick={() => {
                    if (requiresDangerConfirmation(item.value)) {
                      setOpen(false)
                      setPendingDangerMode(item.value)
                      return
                    }
                    applyMode(item.value)
                    setOpen(false)
                  }}
                  className={`flex h-8.5 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
                    isSelected
                      ? 'bg-[rgba(244,239,232,0.92)] font-medium text-[#1F1A16]'
                      : 'text-[#302A26] hover:bg-[rgba(246,242,236,0.88)]'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {isSelected ? (
                    <span className="material-symbols-outlined text-[15px] text-[#2C2622]">check</span>
                  ) : (
                    <span className="text-[12px] text-[#9B8E83]">{item.shortcut}</span>
                  )}
                </button>
              )
            })}
          </div>
          <div className="mt-1 border-t border-[rgba(117,98,82,0.12)] px-2 pb-1 pt-2">
            {advancedPermissionItems.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setOpen(false)
                  setPendingDangerMode(item.value)
                }}
                className="flex w-full flex-col items-start rounded-[10px] px-2.5 py-1.5 text-left transition-colors hover:bg-[rgba(246,242,236,0.88)]"
              >
                <span className="text-[13px] text-[#302A26]">{item.label}</span>
                <span className="text-[12px] text-[#9B9188]">{item.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dangerous permission confirmation dialog */}
      {pendingDangerMode && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 pl-[var(--sidebar-width)]" onClick={() => setPendingDangerMode(null)}>
          <div
            className="w-[420px] rounded-2xl bg-[var(--color-surface-container-lowest)] border border-[var(--color-border)] shadow-[var(--shadow-dropdown)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-4 bg-[var(--color-error)]/8 border-b border-[var(--color-error)]/15">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[var(--color-error)]/12">
                <span className="material-symbols-outlined text-[22px] text-[var(--color-error)]">warning</span>
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--color-text-primary)]">{t('permMode.enableDangerTitle')}</div>
                <div className="text-xs text-[var(--color-text-tertiary)] mt-0.5">{t('permMode.enableDangerSubtitle')}</div>
              </div>
            </div>

            {/* Body */}
            <div className="px-5 py-4">
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed mb-3" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(t('permMode.enableDangerBody')) }} />
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--color-surface-container)] border border-[var(--color-border)]" title={workDir}>
                <span className="material-symbols-outlined text-[16px] text-[var(--color-text-tertiary)] shrink-0">folder</span>
                <code className="text-xs font-[var(--font-mono)] text-[var(--color-text-primary)] truncate">{workDir}</code>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-[var(--color-text-secondary)]">
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[14px] text-[var(--color-error)] mt-0.5">check</span>
                  {t('permMode.permReadWrite')}
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[14px] text-[var(--color-error)] mt-0.5">check</span>
                  {t('permMode.permShell')}
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[14px] text-[var(--color-error)] mt-0.5">check</span>
                  {t('permMode.permPackages')}
                </li>
              </ul>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)] bg-[var(--color-surface-container-low)]">
              <button
                onClick={() => setPendingDangerMode(null)}
                className="px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={() => {
                  if (pendingDangerMode) {
                    applyMode(pendingDangerMode)
                  }
                  setPendingDangerMode(null)
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--color-error)] hover:opacity-90 rounded-lg transition-colors"
              >
                {t('permMode.enableDangerBtn')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
