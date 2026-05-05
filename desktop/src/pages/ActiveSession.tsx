import { useEffect, useMemo, useRef, useState } from 'react'
import { useTabStore } from '../stores/tabStore'
import { useSessionStore } from '../stores/sessionStore'
import { useChatStore } from '../stores/chatStore'
import { useCLITaskStore } from '../stores/cliTaskStore'
import { useTeamStore } from '../stores/teamStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useUIStore } from '../stores/uiStore'
import { useTranslation } from '../i18n'
import { MessageList } from '../components/chat/MessageList'
import { ChatInput } from '../components/chat/ChatInput'
import { SessionInspectDrawer, type SessionInspectView } from '../components/chat/SessionInspectDrawer'
import { TeamStatusBar } from '../components/teams/TeamStatusBar'
import { SessionTaskBar } from '../components/chat/SessionTaskBar'
import { EmptySessionOverview } from '../components/home/EmptySessionOverview'
import type { PermissionMode } from '../types/settings'

const TASK_POLL_INTERVAL_MS = 1000

export function ActiveSession() {
  const activeTabId = useTabStore((s) => s.activeTabId)
  const sessions = useSessionStore((s) => s.sessions)
  const connectToSession = useChatStore((s) => s.connectToSession)
  const sessionState = useChatStore((s) => activeTabId ? s.sessions[activeTabId] : undefined)
  const fetchSessionTasks = useCLITaskStore((s) => s.fetchSessionTasks)
  const trackedTaskSessionId = useCLITaskStore((s) => s.sessionId)
  const tasks = useCLITaskStore((s) => s.tasks)
  const hasIncompleteTasks = useCLITaskStore((s) => s.tasks.some((task) => task.status !== 'completed'))
  const currentModel = useSettingsStore((s) => s.currentModel)
  const permissionMode = useSettingsStore((s) => s.permissionMode)
  const addToast = useUIStore((s) => s.addToast)
  const chatState = sessionState?.chatState ?? 'idle'
  const tokenUsage = sessionState?.tokenUsage ?? { input_tokens: 0, output_tokens: 0 }

  const session = sessions.find((s) => s.id === activeTabId)
  const memberInfo = useTeamStore((s) => activeTabId ? s.getMemberBySessionId(activeTabId) : null)
  const activeTeam = useTeamStore((s) => s.activeTeam)
  const isMemberSession = !!memberInfo
  const t = useTranslation()
  const [viewMenuOpen, setViewMenuOpen] = useState(false)
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false)
  const [inspectView, setInspectView] = useState<SessionInspectView | null>(null)
  const viewMenuRef = useRef<HTMLDivElement>(null)
  const workspaceMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (activeTabId) {
      connectToSession(activeTabId)
    }
  }, [activeTabId, connectToSession])

  useEffect(() => {
    if (!activeTabId || isMemberSession) return

    const shouldPollTasks =
      chatState !== 'idle' ||
      (trackedTaskSessionId === activeTabId && hasIncompleteTasks)

    if (!shouldPollTasks) return

    void fetchSessionTasks(activeTabId)

    const timer = setInterval(() => {
      void fetchSessionTasks(activeTabId)
    }, TASK_POLL_INTERVAL_MS)

    return () => clearInterval(timer)
  }, [
    activeTabId,
    isMemberSession,
    chatState,
    trackedTaskSessionId,
    hasIncompleteTasks,
    fetchSessionTasks,
  ])

  const messages = sessionState?.messages ?? []
  const streamingText = sessionState?.streamingText ?? ''
  const isEmpty = messages.length === 0 && !streamingText
  const isActive = chatState !== 'idle'
  const totalTokens = tokenUsage.input_tokens + tokenUsage.output_tokens
  const workspaceName = getWorkspaceName(session)
  const sessionTitle = getSessionDisplayTitle(session?.title, t)

  const lastUpdated = useMemo(() => {
    if (!session?.modifiedAt) return ''
    const diff = Date.now() - new Date(session.modifiedAt).getTime()
    if (diff < 60000) return t('session.timeJustNow')
    if (diff < 3600000) return t('session.timeMinutes', { n: Math.floor(diff / 60000) })
    if (diff < 86400000) return t('session.timeHours', { n: Math.floor(diff / 3600000) })
    return t('session.timeDays', { n: Math.floor(diff / 86400000) })
  }, [session?.modifiedAt, t])

  const permissionModeLabels: Record<PermissionMode, string> = {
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

  useEffect(() => {
    if (!viewMenuOpen) return

    const handleClick = (event: MouseEvent) => {
      if (viewMenuRef.current && !viewMenuRef.current.contains(event.target as Node)) {
        setViewMenuOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setViewMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [viewMenuOpen])

  useEffect(() => {
    if (!workspaceMenuOpen) return

    const handleClick = (event: MouseEvent) => {
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(event.target as Node)) {
        setWorkspaceMenuOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setWorkspaceMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [workspaceMenuOpen])

  useEffect(() => {
    if (isEmpty) {
      setInspectView(null)
    }
  }, [isEmpty])

  if (!activeTabId) return null

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#FCFBF8] text-on-surface">
      {isMemberSession && (
        <div className="shrink-0 border-b border-[var(--color-border)] bg-[var(--color-surface-container)]">
          <div className="mx-auto flex max-w-[760px] items-center justify-between gap-4 px-6 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                {memberInfo?.status === 'running' && (
                  <span className="flex h-2 w-2 rounded-full bg-[var(--color-warning)] animate-pulse-dot" />
                )}
                {memberInfo?.status === 'completed' && (
                  <span className="material-symbols-outlined text-[14px] text-[var(--color-success)]" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                )}
                <span className="material-symbols-outlined text-[14px] text-[var(--color-text-tertiary)]">smart_toy</span>
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {memberInfo?.role}
                </span>
                {activeTeam && (
                  <span className="text-[10px] text-[var(--color-text-tertiary)]">
                    @ {activeTeam.name}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">
                {t('teams.memberSessionHint')}
              </p>
            </div>
            <button
              onClick={() => {
                if (activeTeam?.leadSessionId) {
                  useTabStore.getState().openTab(
                    activeTeam.leadSessionId,
                    t('teams.leader'),
                    'session',
                  )
                }
              }}
              disabled={!activeTeam?.leadSessionId}
              className="flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] disabled:opacity-50 disabled:hover:text-[var(--color-text-secondary)]"
            >
              <span className="material-symbols-outlined text-[14px]">arrow_back</span>
              {t('teams.backToLeader')}
            </button>
          </div>
        </div>
      )}

      {isEmpty ? (
        <div className="flex-1 overflow-y-auto">
          <div className="cc-fluid-column cc-fluid-column--overview mx-auto flex min-h-full flex-col pb-12 pt-12">
            {isMemberSession ? (
              <div className="flex flex-1 items-center justify-center px-6 pb-32">
                <div className="flex max-w-md flex-col items-center text-center">
                  <span className="material-symbols-outlined mb-4 text-[48px] text-[var(--color-text-tertiary)]">smart_toy</span>
                  <p className="text-[var(--color-text-secondary)]">
                    {memberInfo?.status === 'running'
                      ? `${memberInfo.role} ${t('teams.working')}`
                      : t('teams.noMessages')}
                  </p>
                </div>
              </div>
            ) : (
              <EmptySessionOverview
                currentModelName={currentModel?.name ?? null}
                permissionLabel={permissionModeLabels[permissionMode] ?? permissionMode}
                sessions={sessions}
                t={t}
              />
            )}
          </div>
        </div>
      ) : (
        <>
          {!isMemberSession && (
            <div className="shrink-0 border-b border-[rgba(112,94,79,0.10)] bg-[rgba(252,251,248,0.92)]">
              <div className="flex min-h-[40px] w-full items-start justify-between gap-4 px-4 py-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px] text-[#3A322B]">
                    <div ref={workspaceMenuRef} className="relative min-w-0">
                      <button
                        type="button"
                        onClick={() => setWorkspaceMenuOpen((value) => !value)}
                        className="flex max-w-[320px] min-w-0 items-center gap-1 rounded-[6px] px-1 py-0.5 text-left transition-colors hover:bg-[#F6F1EA]"
                      >
                        <span className="material-symbols-outlined text-[12px] text-[#8B7E72]">folder</span>
                        <span className="truncate font-medium">{workspaceName}</span>
                        <span className="text-[#B8AEA4]">/</span>
                        <span className="truncate text-[#6E6358]">{sessionTitle}</span>
                        <span className="material-symbols-outlined text-[11px] text-[#8B7E72]">expand_more</span>
                      </button>

                      {workspaceMenuOpen && (
                        <div className="absolute left-0 top-full z-20 mt-2 w-[196px] rounded-[14px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] py-1.5 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                if (session?.workDir) {
                                  const mod = await import('@tauri-apps/plugin-shell')
                                  await mod.open(session.workDir)
                                }
                              } catch {
                                addToast({ type: 'error', message: t('chat.openFolderFailed') })
                              } finally {
                                setWorkspaceMenuOpen(false)
                              }
                            }}
                            className="flex h-8.5 w-full items-center px-4 text-left text-[13px] text-[#302A26] transition-colors hover:bg-[rgba(246,242,236,0.88)]"
                          >
                            {t('chat.showInExplorer')}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                if (session?.workDir) {
                                  await navigator.clipboard.writeText(session.workDir)
                                  addToast({ type: 'success', message: t('chat.pathCopied') })
                                }
                              } catch {
                                addToast({ type: 'error', message: t('chat.copyPathFailed') })
                              } finally {
                                setWorkspaceMenuOpen(false)
                              }
                            }}
                            className="flex h-8.5 w-full items-center px-4 text-left text-[13px] text-[#302A26] transition-colors hover:bg-[rgba(246,242,236,0.88)]"
                          >
                            {t('chat.copyPath')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-[-1px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pl-1 text-[9.5px] text-[#9A8F84]">
                    {isActive && (
                      <span className="flex items-center gap-1 text-[#5D7D54]">
                        <span className="h-1 w-1 rounded-full bg-[#6EAF5F] animate-pulse-dot" />
                        {t('session.active')}
                      </span>
                    )}
                    {totalTokens > 0 && <span>{totalTokens.toLocaleString()} t</span>}
                    {lastUpdated && <span>{t('session.lastUpdated', { time: lastUpdated })}</span>}
                    {session?.messageCount !== undefined && session.messageCount > 0 && (
                      <span>{t('session.messages', { count: session.messageCount })}</span>
                    )}
                  </div>

                  {session?.workDirExists === false && (
                    <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-[var(--color-error)]/20 bg-[var(--color-error)]/8 px-3 py-1.5 text-[11px] text-[var(--color-error)]">
                      <span className="material-symbols-outlined text-[14px]">warning</span>
                      <span className="truncate">
                        {t('session.workspaceUnavailable', { dir: session.workDir || 'directory no longer exists' })}
                      </span>
                    </div>
                  )}
                </div>

                <div ref={viewMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMenuOpen((value) => !value)}
                    aria-label={t('chat.openSessionViews')}
                    className="flex h-6 items-center gap-0 rounded-[7px] border border-[rgba(112,94,79,0.10)] bg-white px-1 text-[#6E6358] transition-colors hover:bg-[#F7F3ED]"
                  >
                    <span className="material-symbols-outlined text-[12px]">dock_to_right</span>
                    <span className="material-symbols-outlined text-[10px]">expand_more</span>
                  </button>

                  {viewMenuOpen && (
                    <div className="absolute right-0 top-full z-20 mt-2 w-[214px] rounded-[16px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] py-1.5 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
                      {[
                        { icon: 'play_arrow', label: t('chat.sessionPreview'), value: 'preview' as const },
                        { icon: 'difference', label: t('chat.sessionDiff'), value: 'diff' as const },
                        { icon: 'terminal', label: t('chat.sessionTerminal'), value: 'terminal' as const },
                        { icon: 'checklist', label: t('chat.sessionTasks'), value: 'tasks' as const },
                        { icon: 'format_list_bulleted', label: t('chat.sessionPlan'), value: 'plan' as const },
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setInspectView(item.value)
                            setViewMenuOpen(false)
                          }}
                          className="flex h-8.5 w-full items-center gap-2 px-3 text-left text-[13px] text-[#302A26] transition-colors hover:bg-[rgba(246,242,236,0.88)]"
                        >
                          <span className="material-symbols-outlined text-[16px] text-[#7E7268]">{item.icon}</span>
                          <span className="flex-1 truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex min-h-0 flex-1">
            <MessageList />
            {inspectView && (
              <SessionInspectDrawer
                view={inspectView}
                messages={messages}
                streamingText={streamingText}
                tasks={tasks}
                onClose={() => setInspectView(null)}
              />
            )}
          </div>
        </>
      )}

      {!isMemberSession && <SessionTaskBar />}

      <TeamStatusBar />

      <ChatInput />
    </div>
  )
}

function getWorkspaceName(session?: { workDir?: string | null; projectPath?: string | null; title?: string }) {
  const key = (session?.workDir || session?.projectPath || '').trim()
  if (!key) return session?.title || 'Workspace'

  const normalized = key.replace(/\\/g, '/').split('/').filter(Boolean)
  return normalized[normalized.length - 1] || key
}

function getSessionDisplayTitle(
  title: string | undefined,
  t: ReturnType<typeof useTranslation>,
) {
  if (!title || title === 'Untitled') return t('session.untitled')
  if (title === 'New Session') return t('sidebar.newSession')
  return title
}
