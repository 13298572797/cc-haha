import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { useSessionStore } from '../../stores/sessionStore'
import { useUIStore, type SettingsTab } from '../../stores/uiStore'
import { useTranslation } from '../../i18n'
import type { SessionListItem } from '../../types/session'
import { useTabStore, SETTINGS_TAB_ID, SCHEDULED_TAB_ID } from '../../stores/tabStore'
import { useChatStore } from '../../stores/chatStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { searchApi } from '../../api/search'

const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
const isWindows = typeof navigator !== 'undefined' && /Win/.test(navigator.platform)
const PINNED_SESSIONS_STORAGE_KEY = 'cc-haha-pinned-sessions'

type SessionGroup = {
  key: string
  title: string
  modifiedAt: string
  items: SessionListItem[]
}

export function Sidebar() {
  const sessions = useSessionStore((s) => s.sessions)
  const selectedProjects = useSessionStore((s) => s.selectedProjects)
  const error = useSessionStore((s) => s.error)
  const fetchSessions = useSessionStore((s) => s.fetchSessions)
  const createSession = useSessionStore((s) => s.createSession)
  const deleteSession = useSessionStore((s) => s.deleteSession)
  const archiveSession = useSessionStore((s) => s.archiveSession)
  const renameSession = useSessionStore((s) => s.renameSession)
  const addToast = useUIStore((s) => s.addToast)
  const theme = useUIStore((s) => s.theme)
  const themeMode = useUIStore((s) => s.themeMode)
  const setThemeMode = useUIStore((s) => s.setThemeMode)
  const fontPreset = useUIStore((s) => s.fontPreset)
  const setFontPreset = useUIStore((s) => s.setFontPreset)
  const setPendingSettingsTab = useUIStore((s) => s.setPendingSettingsTab)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const locale = useSettingsStore((s) => s.locale)
  const setLocale = useSettingsStore((s) => s.setLocale)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchVisible, setSearchVisible] = useState(false)
  const [backendSearchSessionIds, setBackendSearchSessionIds] = useState<Set<string> | null>(null)
  const [backendSearchLoading, setBackendSearchLoading] = useState(false)
  const [moreMenuPosition, setMoreMenuPosition] = useState<{ x: number; y: number } | null>(null)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false)
  const [appearanceMenuOpen, setAppearanceMenuOpen] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [pinnedSessionIds, setPinnedSessionIds] = useState<string[]>([])
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null)
  const [pinDropActive, setPinDropActive] = useState(false)
  const startDraggingRef = useRef<(() => Promise<void>) | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const footerMenusRef = useRef<HTMLDivElement | null>(null)
  const t = useTranslation()

  const labels = {
    identity: 'local@desktop',
    settings: locale === 'zh' ? '设置' : 'Settings',
    language: locale === 'zh' ? '语言' : 'Language',
    about: locale === 'zh' ? '关于' : 'About',
    getHelp: locale === 'zh' ? '获取帮助' : 'Get help',
    viewPlans: locale === 'zh' ? '查看所有方案' : 'View all plans',
    getApps: locale === 'zh' ? '获取应用和扩展' : 'Get apps and extensions',
    giftClaude: locale === 'zh' ? '赠送 Claude' : 'Gift Claude',
    learnMore: locale === 'zh' ? '了解更多' : 'Learn more',
    logout: locale === 'zh' ? '退出登录' : 'Log out',
    languageZh: locale === 'zh' ? '简体中文' : 'Chinese',
    languageEn: 'English',
    themeTitle: locale === 'zh' ? '主题' : 'Theme',
    themeLight: locale === 'zh' ? '浅色' : 'Light',
    themeDark: locale === 'zh' ? '深色' : 'Dark',
    themeSystem: locale === 'zh' ? '跟随系统' : 'Match system',
    fontTitle: locale === 'zh' ? '字体' : 'Font',
    fontAnthropic: 'Anthropic Sans',
    fontSystem: locale === 'zh' ? '系统字体' : 'System',
    helpSoon: locale === 'zh' ? '帮助入口稍后接入' : 'Help menu coming soon',
    plansSoon: locale === 'zh' ? '本地版暂不提供套餐页' : 'Plans page is not available in local mode',
    giftSoon: locale === 'zh' ? '本地版暂不提供赠礼入口' : 'Gift flow is not available in local mode',
    logoutSoon: locale === 'zh' ? '本地模式无需退出登录' : 'Local mode does not require sign out',
    extensionsReady: locale === 'zh' ? '已打开技能与扩展页面' : 'Opened skills and extensions',
    aboutReady: locale === 'zh' ? '已打开关于页面' : 'Opened about page',
    switchToLight: locale === 'zh' ? '切换到浅色主题' : 'Switch to light theme',
    switchToDark: locale === 'zh' ? '切换到深色主题' : 'Switch to dark theme',
    switchToAppearance: locale === 'zh' ? '打开主题和字体菜单' : 'Open theme and font menu',
  }

  useEffect(() => {
    fetchSessions()
  }, [fetchSessions])

  useEffect(() => {
    if (!contextMenu) return
    const close = () => setContextMenu(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [contextMenu])

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PINNED_SESSIONS_STORAGE_KEY)
      if (!stored) return
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed)) {
        setPinnedSessionIds(parsed.filter((item): item is string => typeof item === 'string'))
      }
    } catch {
      // Ignore malformed local pin state.
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(PINNED_SESSIONS_STORAGE_KEY, JSON.stringify(pinnedSessionIds))
    } catch {
      // Ignore storage write failures.
    }
  }, [pinnedSessionIds])

  useEffect(() => {
    if (!moreMenuPosition) return
    const close = () => setMoreMenuPosition(null)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [moreMenuPosition])

  useEffect(() => {
    if (!accountMenuOpen && !appearanceMenuOpen) return

    const handleClick = (event: MouseEvent) => {
      if (footerMenusRef.current?.contains(event.target as Node)) return
      setAccountMenuOpen(false)
      setLanguageMenuOpen(false)
      setAppearanceMenuOpen(false)
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setAccountMenuOpen(false)
      setLanguageMenuOpen(false)
      setAppearanceMenuOpen(false)
    }

    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [accountMenuOpen, appearanceMenuOpen])

  useEffect(() => {
    if (!isTauri) return
    import(/* @vite-ignore */ '@tauri-apps/api/window')
      .then(({ getCurrentWindow }) => {
        const win = getCurrentWindow()
        startDraggingRef.current = () => win.startDragging()
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const revealSearch = () => {
      setSearchVisible(true)
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      })
    }

    window.addEventListener('sidebar-search-request', revealSearch)
    return () => window.removeEventListener('sidebar-search-request', revealSearch)
  }, [])

  useEffect(() => {
    const query = searchQuery.trim()
    if (query.length < 2) {
      setBackendSearchSessionIds(null)
      setBackendSearchLoading(false)
      return
    }

    let cancelled = false
    setBackendSearchLoading(true)
    const timer = window.setTimeout(() => {
      void searchApi.searchSessions(query)
        .then((sessionMatches) => {
          if (cancelled) return
          setBackendSearchSessionIds(new Set(sessionMatches.results.map((result) => result.sessionId)))
        })
        .catch(() => {
          if (cancelled) return
          setBackendSearchSessionIds(null)
        })
        .finally(() => {
          if (!cancelled) setBackendSearchLoading(false)
        })
    }, 220)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [searchQuery])

  const filteredSessions = useMemo(() => {
    let result = sessions
    if (selectedProjects.length > 0) {
      result = result.filter((session) => selectedProjects.includes(session.projectPath))
    }
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      result = result.filter((session) => {
        const project = getProjectName(session).toLowerCase()
        return (
          session.title.toLowerCase().includes(query) ||
          project.includes(query) ||
          (session.workDir || '').toLowerCase().includes(query) ||
          backendSearchSessionIds?.has(session.id) === true
        )
      })
    }
    return result
  }, [backendSearchSessionIds, searchQuery, selectedProjects, sessions])

  const pinnedSessionSet = useMemo(() => new Set(pinnedSessionIds), [pinnedSessionIds])

  const pinnedSessions = useMemo(() => {
    const order = new Map(pinnedSessionIds.map((id, index) => [id, index]))
    return filteredSessions
      .filter((session) => pinnedSessionSet.has(session.id))
      .sort((left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0))
  }, [filteredSessions, pinnedSessionIds, pinnedSessionSet])

  const regularSessions = useMemo(
    () => filteredSessions.filter((session) => !pinnedSessionSet.has(session.id)),
    [filteredSessions, pinnedSessionSet],
  )

  const sessionGroups = useMemo(() => groupSessionsByProject(regularSessions), [regularSessions])

  const handleContextMenu = useCallback((event: React.MouseEvent, id: string) => {
    event.preventDefault()
    setContextMenu({ id, x: event.clientX, y: event.clientY })
  }, [])

  const openContextMenuFromButton = useCallback((event: React.MouseEvent, id: string) => {
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    setContextMenu({ id, x: rect.right - 4, y: rect.top + 20 })
  }, [])

  const handleDelete = useCallback(async (id: string) => {
    setContextMenu(null)
    await deleteSession(id)
  }, [deleteSession])

  const handleTogglePinned = useCallback((id: string) => {
    setContextMenu(null)
    setPinnedSessionIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }, [])

  const getDraggedSessionId = useCallback((event: React.DragEvent) => {
    return event.dataTransfer.getData('application/x-claw-session-id') || event.dataTransfer.getData('text/plain') || draggedSessionId
  }, [draggedSessionId])

  const handleSessionDragStart = useCallback((event: React.DragEvent, id: string) => {
    setDraggedSessionId(id)
    setContextMenu(null)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-claw-session-id', id)
    event.dataTransfer.setData('text/plain', id)
  }, [])

  const handleSessionDragEnd = useCallback(() => {
    setDraggedSessionId(null)
    setPinDropActive(false)
  }, [])

  const handlePinnedDragOver = useCallback((event: React.DragEvent) => {
    const id = getDraggedSessionId(event)
    if (!id) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setPinDropActive(true)
  }, [getDraggedSessionId])

  const handlePinnedDragLeave = useCallback((event: React.DragEvent) => {
    const nextTarget = event.relatedTarget
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return
    setPinDropActive(false)
  }, [])

  const handlePinnedDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    const id = getDraggedSessionId(event)
    if (id) {
      setPinnedSessionIds((current) => current.includes(id) ? current : [...current, id])
    }
    setDraggedSessionId(null)
    setPinDropActive(false)
  }, [getDraggedSessionId])

  const handleRegularDragOver = useCallback((event: React.DragEvent) => {
    const id = getDraggedSessionId(event)
    if (!id || !pinnedSessionSet.has(id)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [getDraggedSessionId, pinnedSessionSet])

  const handleRegularDrop = useCallback((event: React.DragEvent) => {
    const id = getDraggedSessionId(event)
    if (!id) return
    event.preventDefault()
    setPinnedSessionIds((current) => current.filter((item) => item !== id))
    setDraggedSessionId(null)
    setPinDropActive(false)
  }, [getDraggedSessionId])

  const handleStartRename = useCallback((id: string, currentTitle: string) => {
    setContextMenu(null)
    setRenamingId(id)
    setRenameValue(currentTitle)
  }, [])

  const handleCreateSiblingSession = useCallback(async (session: SessionListItem) => {
    setContextMenu(null)
    try {
      const newSessionId = await createSession(session.workDir || undefined)
      const baseTitle = getSessionDisplayTitle(session.title, t)
      const newTitle = locale === 'zh' ? `${baseTitle} 后续会话` : `${baseTitle} follow-up`
      await renameSession(newSessionId, newTitle)
      useTabStore.getState().openTab(newSessionId, newTitle)
      useChatStore.getState().connectToSession(newSessionId)
      addToast({
        type: 'success',
        message: locale === 'zh' ? '已在同目录创建新会话' : 'Created a new session in the same folder',
        duration: 2200,
      })
    } catch (error) {
      addToast({
        type: 'error',
        message: error instanceof Error ? error.message : locale === 'zh' ? '创建同目录新会话失败' : 'Failed to create sibling session',
      })
    }
  }, [addToast, createSession, locale, renameSession, t])

  const handleArchiveSession = useCallback(() => {
    setContextMenu(null)
    addToast({
      type: 'info',
      message: locale === 'zh' ? '归档入口下一步接上' : 'Archive flow will be wired next',
      duration: 2200,
    })
  }, [addToast, locale])

  const handleArchiveSessionReal = useCallback(async (id: string) => {
    void handleArchiveSession
    setContextMenu(null)
    try {
      await archiveSession(id)
      addToast({
        type: 'success',
        message: locale === 'zh' ? '已归档会话' : 'Session archived',
        duration: 2200,
      })
    } catch (error) {
      addToast({
        type: 'error',
        message: error instanceof Error ? error.message : locale === 'zh' ? '归档失败' : 'Archive failed',
      })
    }
  }, [addToast, archiveSession, locale])

  const handleFinishRename = useCallback(async () => {
    if (renamingId && renameValue.trim()) {
      await renameSession(renamingId, renameValue.trim())
    }
    setRenamingId(null)
    setRenameValue('')
  }, [renameSession, renameValue, renamingId])

  const handleSidebarDrag = useCallback((event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('button, input, textarea, select, a, [role="button"]')) return
    startDraggingRef.current?.()
  }, [])

  const closeFooterMenus = useCallback(() => {
    setAccountMenuOpen(false)
    setLanguageMenuOpen(false)
    setAppearanceMenuOpen(false)
  }, [])

  const openSettings = useCallback((tab?: SettingsTab) => {
    setPendingSettingsTab(tab ?? 'general')
    useTabStore.getState().openTab(SETTINGS_TAB_ID, t('sidebar.settings'), 'settings')
    closeFooterMenus()
  }, [closeFooterMenus, setPendingSettingsTab, t])

  return (
    <aside
      onMouseDown={handleSidebarDrag}
      className="flex h-full w-[304px] select-none bg-[#FCFBF8] px-2.5 pb-2.5 pt-[10px]"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] border border-[rgba(112,94,79,0.07)] bg-[#FBF9F4] shadow-[0_1px_0_rgba(255,255,255,0.92),0_10px_24px_rgba(52,38,28,0.024)]">
        <div className={`shrink-0 px-4 ${isTauri && !isWindows ? 'pt-2.5' : 'pt-2.5'} pb-2`}>
          <div className="flex items-center gap-2">
            <div className="ml-2.5 flex h-4 w-4 items-center justify-center text-[#786C61]">
              <span
                className="material-symbols-outlined text-[12px]"
                style={{ fontVariationSettings: "'FILL' 0, 'wght' 250, 'GRAD' 0, 'opsz' 20" }}
              >
                chat_bubble_outline
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-[10px] border border-[rgba(112,94,79,0.04)] bg-[rgba(255,255,255,0.992)] px-2.5 py-1 text-[12px] font-medium text-[#2E2822] shadow-[0_1px_0_rgba(255,255,255,0.94),0_2px_4px_rgba(56,43,32,0.014)]">
              <span
                className="material-symbols-outlined text-[11px]"
                style={{ fontVariationSettings: "'FILL' 0, 'wght' 250, 'GRAD' 0, 'opsz' 20" }}
              >
                code
              </span>
              {t('titlebar.code')}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-0.5 px-4 pb-2">
          <SidebarAction
            icon="add"
            label={t('sidebar.newSession')}
            onClick={async () => {
              try {
                const currentTabId = useTabStore.getState().activeTabId
                const currentSession = currentTabId
                  ? useSessionStore.getState().sessions.find((session) => session.id === currentTabId)
                  : null
                const workDir = currentSession?.workDir || undefined
                const sessionId = await useSessionStore.getState().createSession(workDir)
                useTabStore.getState().openTab(sessionId, t('sidebar.newSession'))
                useChatStore.getState().connectToSession(sessionId)
              } catch (error) {
                addToast({
                  type: 'error',
                  message: error instanceof Error ? error.message : t('sidebar.sessionListFailed'),
                })
              }
            }}
          />

          <SidebarAction
            icon="tune"
            label={t('sidebar.customize')}
            active={activeTabId === SETTINGS_TAB_ID}
            onClick={() => openSettings('general')}
          />

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              const rect = event.currentTarget.getBoundingClientRect()
              setMoreMenuPosition((current) =>
                current
                  ? null
                  : {
                      x: rect.right + 10,
                      y: rect.top - 6,
                    },
              )
            }}
            className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] text-[#64584E] transition-colors duration-200 hover:bg-[rgba(244,239,231,0.72)] hover:text-[#2E2822]"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[17px] text-[#7B6F64]">keyboard_arrow_right</span>
            {t('sidebar.more')}
          </button>
        </div>

        {(searchVisible || searchQuery) && (
          <div className="px-4 pb-2">
            <div className="flex h-8 items-center gap-2 rounded-[12px] border border-[rgba(128,108,93,0.09)] bg-[rgba(255,255,255,0.78)] px-3">
              <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#9B8E83]">search</span>
              <input
                ref={searchInputRef}
                id="sidebar-search"
                type="text"
                placeholder={t('sidebar.searchPlaceholder')}
                value={searchQuery}
                onBlur={() => {
                  if (!searchQuery.trim()) {
                    setSearchVisible(false)
                  }
                }}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-full w-full bg-transparent text-[12px] text-[#3D352D] outline-none placeholder:text-[#A19488]"
              />
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setSearchQuery('')
                  setSearchVisible(false)
                }}
                aria-label="Close search"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#9E9186] transition-colors hover:bg-[rgba(0,0,0,0.04)] hover:text-[#564B42]"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
              </button>
              </div>
              {searchQuery.trim().length >= 2 && (
                <div className="mt-1 px-1 text-[10px] text-[#9A8E82]">
                  {backendSearchLoading
                    ? (locale === 'zh' ? '正在搜索会话...' : 'Searching sessions...')
                    : backendSearchSessionIds !== null
                      ? (locale === 'zh'
                          ? `后端会话搜索：${backendSearchSessionIds.size} 个匹配`
                          : `Backend session search: ${backendSearchSessionIds.size} matches`)
                      : (locale === 'zh' ? '后端会话搜索暂不可用，显示本地匹配' : 'Backend session search unavailable; showing local matches')}
                </div>
              )}
            </div>
          )}

        <div
          onDragOver={handlePinnedDragOver}
          onDragLeave={handlePinnedDragLeave}
          onDrop={handlePinnedDrop}
          className={`mx-2 rounded-[12px] px-2 pb-1 pt-1 transition-colors ${
            pinDropActive ? 'bg-[rgba(232,227,219,0.72)]' : ''
          }`}
        >
          <div className="px-2.5 text-[11px] font-medium text-[#8D8176]">
            {t('sidebar.pinned')}
          </div>
          {pinnedSessions.length > 0 ? (
            <div className="mt-0.5 flex flex-col gap-0.5">
              {pinnedSessions.map((session) => (
                <div
                  key={session.id}
                  draggable
                  onDragStart={(event) => handleSessionDragStart(event, session.id)}
                  onDragEnd={handleSessionDragEnd}
                  onMouseDown={(event) => event.stopPropagation()}
                  onContextMenu={(event) => handleContextMenu(event, session.id)}
                  className={`group flex h-7 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] transition-colors duration-150 ${
                    session.id === activeTabId
                      ? 'bg-[rgba(228,224,217,0.92)] text-[#2E2822]'
                      : 'text-[#6B6055] hover:bg-[rgba(244,239,231,0.72)] hover:text-[#2E2822]'
                  } ${draggedSessionId === session.id ? 'opacity-55' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      useTabStore.getState().openTab(session.id, getSessionDisplayTitle(session.title, t))
                      useChatStore.getState().connectToSession(session.id)
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-[#9C9085]">keep</span>
                    <span className="flex-1 truncate leading-[1.3]">{getSessionDisplayTitle(session.title, t)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(event) => openContextMenuFromButton(event, session.id)}
                    aria-label="Open session menu"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[#8B8075] opacity-0 transition-opacity hover:bg-[rgba(255,255,255,0.62)] group-hover:opacity-100"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">more_vert</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-0.5 flex h-7 items-center gap-2 rounded-[7px] px-2 text-[12px] text-[#A19488]">
              <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-[#9C9085]">keep</span>
              {locale === 'zh' ? '拖动到上方固定' : t('sidebar.dragToPin')}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-2" onDragOver={handleRegularDragOver} onDrop={handleRegularDrop}>
          {error && (
            <div className="mx-1 mt-2 rounded-xl border border-[var(--color-error)]/20 bg-[var(--color-error)]/5 px-3 py-2">
              <div className="text-xs font-medium text-[var(--color-error)]">{t('sidebar.sessionListFailed')}</div>
              <div className="mt-1 break-words text-[11px] text-[var(--color-text-secondary)]">{error}</div>
              <button
                onClick={() => fetchSessions()}
                className="mt-2 text-[11px] font-medium text-[var(--color-brand)] hover:underline"
              >
                {t('common.retry')}
              </button>
            </div>
          )}

          {filteredSessions.length === 0 && (
            <div className="px-3 py-4 text-center text-xs text-[#9D9084]">
              {searchQuery ? t('sidebar.noMatching') : t('sidebar.noSessions')}
            </div>
          )}

          {sessionGroups.map((group) => (
            <div key={group.key} className="mb-2.5">
              <div className="group/header flex h-7 items-center justify-between px-2">
                <button
                  type="button"
                  className="flex min-w-0 items-center gap-0.5 rounded-[5px] pr-1 text-[11px] font-medium text-[#8C7F73] transition-colors hover:text-[#5E5349]"
                >
                  <span className="truncate">{group.title}</span>
                  <span aria-hidden="true" className="material-symbols-outlined text-[10px] text-[#9D9187]">expand_more</span>
                </button>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const workDir = group.items[0]?.workDir || group.items[0]?.projectPath || undefined
                      const sessionId = await createSession(workDir)
                      useTabStore.getState().openTab(sessionId, t('sidebar.newSession'))
                      useChatStore.getState().connectToSession(sessionId)
                    }}
                    className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] text-[#786C61] transition-colors hover:bg-[rgba(244,239,231,0.88)]"
                    aria-label={t('sidebar.newSession')}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">add</span>
                  </button>
                </div>
              </div>

              {group.items.map((session) => (
                <div key={session.id} className="relative">
                  {renamingId === session.id ? (
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(event) => setRenameValue(event.target.value)}
                      onBlur={handleFinishRename}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void handleFinishRename()
                        if (event.key === 'Escape') {
                          setRenamingId(null)
                          setRenameValue('')
                        }
                      }}
                      className="ml-1 w-full rounded-xl border border-[var(--color-border-focus)] bg-white px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none"
                    />
                  ) : (
                    <div
                      draggable
                      onDragStart={(event) => handleSessionDragStart(event, session.id)}
                      onDragEnd={handleSessionDragEnd}
                      onMouseDown={(event) => event.stopPropagation()}
                      onContextMenu={(event) => handleContextMenu(event, session.id)}
                      className={`group flex h-7 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] transition-colors duration-150 ${
                        session.id === activeTabId
                          ? 'bg-[rgba(228,224,217,0.92)] text-[#2E2822]'
                          : 'text-[#6B6055] hover:bg-[rgba(244,239,231,0.72)] hover:text-[#2E2822]'
                      } ${draggedSessionId === session.id ? 'opacity-55' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          useTabStore.getState().openTab(session.id, getSessionDisplayTitle(session.title, t))
                          useChatStore.getState().connectToSession(session.id)
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className={`flex h-[13px] w-[13px] shrink-0 items-center justify-center rounded-full border ${
                            session.id === activeTabId
                              ? 'border-[#D5C9BC] bg-[rgba(255,255,255,0.84)]'
                              : 'border-dashed border-[#D9CEC2]'
                          }`}
                        >
                          <span
                            className={`h-[4px] w-[4px] rounded-full ${
                              session.id === activeTabId ? 'bg-[#D3683C]' : 'bg-[#DCCFC3]'
                            }`}
                          />
                        </span>
                        <span className="flex-1 truncate leading-[1.3]">{getSessionDisplayTitle(session.title, t)}</span>
                        {!session.workDirExists && (
                          <span className="flex-shrink-0 text-[10px] text-[var(--color-warning)]" title={session.workDir ?? ''}>
                            {t('sidebar.missingDir')}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(event) => openContextMenuFromButton(event, session.id)}
                        aria-label="Open session menu"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[#8B8075] opacity-0 transition-opacity hover:bg-[rgba(255,255,255,0.62)] group-hover:opacity-100"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">more_vert</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="mt-auto border-t border-[rgba(112,94,79,0.06)] px-3 pb-1.5 pt-1.5">
          <div ref={footerMenusRef} className="relative flex h-8 items-center justify-between px-1 text-[12px] text-[#64584E]">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((value) => !value)
                  setAppearanceMenuOpen(false)
                  setLanguageMenuOpen(false)
                }}
                className="flex h-7 min-w-0 items-center gap-1.5 rounded-[8px] px-1.5 text-[12px] text-[#64584E] transition-colors hover:bg-[rgba(244,239,231,0.72)] hover:text-[#2E2822]"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-[#8C8175]">person</span>
                <span className="max-w-[104px] truncate">{t('sidebar.localUser')}</span>
              </button>

              {accountMenuOpen && (
                <div className="absolute bottom-full left-0 z-50 mb-2 w-[232px] rounded-[16px] border border-[rgba(112,94,79,0.16)] bg-[rgba(255,255,255,0.985)] p-2 shadow-[0_16px_38px_rgba(43,34,25,0.14),0_3px_10px_rgba(43,34,25,0.08)] backdrop-blur-sm">
                  <div className="px-2.5 pb-2 pt-1 text-[12px] text-[#85796E]">{labels.identity}</div>

                  <FooterMenuItem
                    icon="settings"
                    label={labels.settings}
                    trailing="Ctrl+,"
                    onClick={() => openSettings('general')}
                  />

                  <div className="relative hidden">
                    <FooterMenuItem
                      icon="language"
                      label={labels.language}
                      trailingIcon="chevron_right"
                      onClick={() => {
                        setLanguageMenuOpen((value) => !value)
                      }}
                    />

                    {languageMenuOpen && (
                      <div className="absolute left-full top-0 ml-2 w-[158px] rounded-[14px] border border-[rgba(112,94,79,0.16)] bg-[rgba(255,255,255,0.985)] p-1.5 shadow-[0_14px_32px_rgba(43,34,25,0.13),0_3px_10px_rgba(43,34,25,0.08)]">
                        <MenuChoiceButton
                          label={labels.languageZh}
                          selected={locale === 'zh'}
                          onClick={() => {
                            setLocale('zh')
                            closeFooterMenus()
                          }}
                        />
                        <MenuChoiceButton
                          label={labels.languageEn}
                          selected={locale === 'en'}
                          onClick={() => {
                            setLocale('en')
                            closeFooterMenus()
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <FooterMenuItem
                    icon="info"
                    label={labels.about}
                    onClick={() => openSettings('about')}
                  />
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAppearanceMenuOpen((value) => !value)
                  setAccountMenuOpen(false)
                  setLanguageMenuOpen(false)
                }}
                aria-label={labels.switchToAppearance}
                className="flex h-7 w-7 items-center justify-center rounded-[8px] text-[#8A7E73] transition-colors hover:bg-[rgba(244,239,231,0.72)] hover:text-[#2E2822]"
              >
                <span aria-hidden="true" className="material-symbols-outlined leading-none" style={{ fontSize: 16 }}>
                  {theme === 'light' ? 'light_mode' : 'dark_mode'}
                </span>
              </button>

              {appearanceMenuOpen && (
                <div className="absolute bottom-full right-0 z-50 mb-2 w-[164px] rounded-[16px] border border-[rgba(112,94,79,0.16)] bg-[rgba(255,255,255,0.985)] p-2 shadow-[0_16px_38px_rgba(43,34,25,0.14),0_3px_10px_rgba(43,34,25,0.08)] backdrop-blur-sm">
                  <div className="px-2.5 pb-1 text-[12px] text-[#8A7E73]">{labels.themeTitle}</div>
                  <MenuChoiceButton
                    label={labels.themeLight}
                    selected={themeMode === 'light'}
                    onClick={() => {
                      setThemeMode('light')
                      closeFooterMenus()
                    }}
                  />
                  <MenuChoiceButton
                    label={labels.themeDark}
                    selected={themeMode === 'dark'}
                    onClick={() => {
                      setThemeMode('dark')
                      closeFooterMenus()
                    }}
                  />
                  <MenuChoiceButton
                    label={labels.themeSystem}
                    selected={themeMode === 'system'}
                    onClick={() => {
                      setThemeMode('system')
                      closeFooterMenus()
                    }}
                  />

                  <div className="my-1 h-px bg-[rgba(122,106,91,0.12)]" />

                  <div className="px-2.5 pb-1 pt-0.5 text-[12px] text-[#8A7E73]">{labels.fontTitle}</div>
                  <MenuChoiceButton
                    label={labels.fontAnthropic}
                    selected={fontPreset === 'anthropic'}
                    onClick={() => {
                      setFontPreset('anthropic')
                      closeFooterMenus()
                    }}
                  />
                  <MenuChoiceButton
                    label={labels.fontSystem}
                    selected={fontPreset === 'system'}
                    onClick={() => {
                      setFontPreset('system')
                      closeFooterMenus()
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {moreMenuPosition && (
        <div
          className="fixed z-50 w-[190px] rounded-[16px] border border-[rgba(112,94,79,0.16)] bg-[rgba(255,255,255,0.985)] p-1.5 shadow-[0_16px_38px_rgba(43,34,25,0.14),0_3px_10px_rgba(43,34,25,0.08)] backdrop-blur-sm"
          style={{ left: moreMenuPosition.x, top: moreMenuPosition.y }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setMoreMenuPosition(null)
              useTabStore.getState().openTab(SCHEDULED_TAB_ID, t('sidebar.scheduled'), 'scheduled')
            }}
            className="flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#7D7065]">inventory_2</span>
            <span className="flex-1 truncate">{locale === 'zh' ? '任务调度' : 'Dispatch'}</span>
            <span className="rounded-full bg-[#3B82F6] px-2 py-[1px] text-[10px] font-semibold text-white">{locale === 'zh' ? '新' : 'New'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMoreMenuPosition(null)
              useTabStore.getState().openTab(SETTINGS_TAB_ID, t('sidebar.settings'), 'settings')
            }}
            className="flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#7D7065]">settings</span>
            <span className="truncate">{locale === 'zh' ? '设置' : 'Settings'}</span>
          </button>
        </div>
      )}

      {contextMenu && (
        <div
          className="fixed z-50 w-[198px] rounded-[10px] border border-[rgba(112,94,79,0.16)] bg-[rgba(255,255,255,0.99)] p-1 shadow-[0_12px_28px_rgba(43,34,25,0.12),0_2px_8px_rgba(43,34,25,0.08)] backdrop-blur-sm"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleTogglePinned(contextMenu.id)}
            className="w-full rounded-[6px] px-3 py-1.5 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
          >
            {locale === 'zh' ? (pinnedSessionSet.has(contextMenu.id) ? '取消固定' : '固定') : (pinnedSessionSet.has(contextMenu.id) ? 'Unpin' : 'Pin')}
          </button>
          <button
            type="button"
            onClick={() => {
              const session = sessions.find((item) => item.id === contextMenu.id)
              handleStartRename(contextMenu.id, session?.title || '')
            }}
            className="w-full rounded-[6px] px-3 py-1.5 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
          >
            {locale === 'zh' ? '重命名' : 'Rename'}
          </button>
          <button
            type="button"
            onClick={() => {
              const session = sessions.find((item) => item.id === contextMenu.id)
              if (session) void handleCreateSiblingSession(session)
            }}
            className="w-full rounded-[6px] px-3 py-1.5 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
          >
            {locale === 'zh' ? '同目录新会话' : 'New in same folder'}
          </button>
          <div className="my-1 h-px bg-[rgba(122,106,91,0.12)]" />
          <button
            type="button"
            onClick={() => void handleArchiveSessionReal(contextMenu.id)}
            className="w-full rounded-[6px] px-3 py-1.5 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
          >
            {locale === 'zh' ? '归档' : 'Archive'}
          </button>
          <button
            type="button"
            onClick={() => handleDelete(contextMenu.id)}
            className="w-full rounded-[6px] px-3 py-1.5 text-left text-[13px] text-[#DC4335] transition-colors hover:bg-[rgba(253,243,241,0.92)]"
          >
            {locale === 'zh' ? '删除' : 'Delete'}
          </button>
        </div>
      )}
    </aside>
  )
}

function SidebarAction({
  icon,
  label,
  onClick,
  active = false,
  compact = false,
}: {
  icon: string
  label: string
  onClick: () => void
  active?: boolean
  compact?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center rounded-[10px] ${compact ? 'h-8 gap-2 pl-2.5 pr-2 text-[12.5px]' : 'h-9 gap-2.5 px-2.5 text-[13px]'} transition-colors duration-200 ${
        active
          ? 'bg-[rgba(232,227,219,0.88)] font-medium text-[#2E2822]'
          : 'text-[#64584E] hover:bg-[rgba(244,239,231,0.72)] hover:text-[#2E2822]'
      }`}
    >
      <span aria-hidden="true" className={`material-symbols-outlined ${compact ? 'text-[15px]' : 'text-[17px]'} text-[#7B6F64]`}>{icon}</span>
      {label}
    </button>
  )
}

function FooterMenuItem({
  icon,
  label,
  onClick,
  trailing,
  trailingIcon,
}: {
  icon: string
  label: string
  onClick: () => void
  trailing?: string
  trailingIcon?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] text-[#342D27] transition-colors hover:bg-[rgba(246,242,236,0.92)]"
    >
      <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#7D7065]">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trailing && <span className="text-[12px] text-[#8E8277]">{trailing}</span>}
      {trailingIcon && <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-[#8E8277]">{trailingIcon}</span>}
    </button>
  )
}

function MenuChoiceButton({
  label,
  selected = false,
  onClick,
}: {
  label: string
  selected?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-8 w-full items-center rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
        selected
          ? 'bg-[rgba(244,239,232,0.92)] font-medium text-[#1F1A16]'
          : 'text-[#302A26] hover:bg-[rgba(246,242,236,0.88)]'
      }`}
    >
      <span className="flex-1 truncate">{label}</span>
      {selected && <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-[#2C2622]">check</span>}
    </button>
  )
}

function groupSessionsByProject(sessions: SessionListItem[]): SessionGroup[] {
  const groups = new Map<string, SessionGroup>()

  for (const session of sessions) {
    const key = getProjectKey(session) || '__ungrouped__'
    const title = getProjectName(session)
    const existing = groups.get(key)

    if (existing) {
      existing.items.push(session)
      if (Date.parse(session.modifiedAt) > Date.parse(existing.modifiedAt)) {
        existing.modifiedAt = session.modifiedAt
      }
      continue
    }

    groups.set(key, {
      key,
      title,
      modifiedAt: session.modifiedAt,
      items: [session],
    })
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      items: [...group.items].sort((left, right) => Date.parse(right.modifiedAt) - Date.parse(left.modifiedAt)),
    }))
    .sort((left, right) => Date.parse(right.modifiedAt) - Date.parse(left.modifiedAt))
}

function getProjectKey(session: Pick<SessionListItem, 'projectPath' | 'workDir'>) {
  return (session.workDir || session.projectPath || '').trim()
}

function getProjectName(session: Pick<SessionListItem, 'projectPath' | 'workDir' | 'title'>) {
  const key = getProjectKey(session)
  if (!key) return session.title || 'General'

  const normalized = key.replace(/\\/g, '/').split('/').filter(Boolean)
  const label = normalized[normalized.length - 1] || key
  return normalizeProjectLabel(label)
}

function normalizeProjectLabel(label: string) {
  const value = label.trim()
  if (!value) return label
  if (/[A-Z]/.test(value) && value === value.toUpperCase()) {
    return value.toLowerCase()
  }
  return value
}

function getSessionDisplayTitle(
  title: string | undefined,
  t: ReturnType<typeof useTranslation>,
) {
  if (!title || title === 'Untitled') return t('session.untitled')
  if (title === 'New Session') return t('sidebar.newSession')
  return title
}
