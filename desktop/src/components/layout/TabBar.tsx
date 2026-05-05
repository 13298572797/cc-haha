import { useEffect, useRef, useCallback, useState } from 'react'
import { SETTINGS_TAB_ID, useTabStore } from '../../stores/tabStore'
import { useUIStore } from '../../stores/uiStore'
import { WindowControls } from './WindowControls'
import { useSessionStore } from '../../stores/sessionStore'
import { useChatStore } from '../../stores/chatStore'
import { useTranslation } from '../../i18n'
import { useSettingsStore } from '../../stores/settingsStore'

const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)

export function TabBar() {
  const tabs = useTabStore((s) => s.tabs)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const setActiveTab = useTabStore((s) => s.setActiveTab)
  const openTab = useTabStore((s) => s.openTab)
  const sidebarOpen = useUIStore((s) => s.sidebarOpen)
  const toggleSidebar = useUIStore((s) => s.toggleSidebar)
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen)
  const setPendingSettingsTab = useUIStore((s) => s.setPendingSettingsTab)
  const addToast = useUIStore((s) => s.addToast)
  const createSession = useSessionStore((s) => s.createSession)
  const connectToSession = useChatStore((s) => s.connectToSession)
  const startDraggingRef = useRef<(() => Promise<void>) | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const [appMenuOpen, setAppMenuOpen] = useState(false)
  const t = useTranslation()
  const locale = useSettingsStore((s) => s.locale)
  const uiText = useCallback((zh: string, en: string) => (locale === 'zh' ? zh : en), [locale])

  const activeIndex = tabs.findIndex((tab) => tab.sessionId === activeTabId)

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
    if (!appMenuOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAppMenuOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAppMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [appMenuOpen])

  const handleTabBarDrag = useCallback((event: React.MouseEvent) => {
    if (event.button !== 0) return
    if ((event.target as HTMLElement).closest('button, input, textarea, select, a, [role="button"], [data-no-window-drag]')) {
      return
    }
    event.preventDefault()
    startDraggingRef.current?.()
  }, [])

  const goRelative = (offset: number) => {
    if (activeIndex < 0) return
    const nextTab = tabs[activeIndex + offset]
    if (!nextTab) return
    setActiveTab(nextTab.sessionId)
  }

  const revealSearch = () => {
    const delay = sidebarOpen ? 0 : 140
    if (!sidebarOpen) {
      setSidebarOpen(true)
    }
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('sidebar-search-request'))
      const input = document.getElementById('sidebar-search') as HTMLInputElement | null
      input?.focus()
      input?.select()
    }, delay)
  }

  const runWindowAction = useCallback(async (action: 'minimize' | 'toggleMaximize') => {
    if (!isTauri) return

    const { getCurrentWindow } = await import(/* @vite-ignore */ '@tauri-apps/api/window')
    const win = getCurrentWindow()

    if (action === 'minimize') {
      await win.minimize()
      return
    }

    await win.toggleMaximize()
  }, [])

  const openSettings = useCallback((tab: 'general' | 'about') => {
    setPendingSettingsTab(tab)
    openTab(SETTINGS_TAB_ID, t('sidebar.settings'), 'settings')
  }, [openTab, setPendingSettingsTab, t])

  const handleCreateSession = useCallback(async () => {
    try {
      const sessionId = await createSession(undefined)
      openTab(sessionId, t('sidebar.newSession'))
      connectToSession(sessionId)
    } catch (error) {
      addToast({
        type: 'error',
        message: error instanceof Error ? error.message : '创建会话失败',
      })
    }
  }, [addToast, connectToSession, createSession, openTab, t])

  const handleCopySelection = useCallback(async () => {
    const text = window.getSelection?.()?.toString().trim()
    if (!text) return
    await navigator.clipboard.writeText(text)
  }, [])

  const menuSections: MenuSection[] = [
    {
      title: uiText('文件', 'File'),
      items: [
        { label: t('sidebar.newSession'), action: () => void handleCreateSession() },
        { label: t('sidebar.settings'), action: () => openSettings('general') },
      ],
    },
    {
      title: uiText('编辑', 'Edit'),
      items: [
        { label: uiText('复制', 'Copy'), action: () => void handleCopySelection() },
        { label: uiText('搜索', 'Search'), action: revealSearch },
      ],
    },
    {
      title: uiText('视图', 'View'),
      items: [
        { label: sidebarOpen ? uiText('隐藏侧边栏', 'Hide sidebar') : uiText('显示侧边栏', 'Show sidebar'), action: toggleSidebar },
      ],
    },
    {
      title: uiText('窗口', 'Window'),
      items: [
        { label: uiText('最小化', 'Minimize'), action: () => void runWindowAction('minimize') },
        { label: uiText('最大化 / 还原', 'Maximize / Restore'), action: () => void runWindowAction('toggleMaximize') },
      ],
    },
    {
      title: uiText('帮助', 'Help'),
      items: [
        { label: uiText('关于', 'About'), action: () => openSettings('about') },
      ],
    },
  ]

  return (
    <div
      data-tauri-drag-region
      className="flex h-[36px] select-none items-center justify-between border-b border-[rgba(112,94,79,0.04)] bg-[#FCFBF8] px-[16px]"
      onMouseDown={handleTabBarDrag}
    >
      <div className="flex items-center gap-1.5">
        <div ref={menuRef} data-no-window-drag className="relative">
          <ToolbarButton
            icon="menu"
            label={uiText('打开应用菜单', 'Open app menu')}
            onClick={() => setAppMenuOpen((value) => !value)}
          />

          {appMenuOpen && (
            <div className="absolute left-0 top-full z-50 mt-1.5 w-[248px] overflow-hidden rounded-[14px] border border-[rgba(112,94,79,0.1)] bg-[rgba(255,255,255,0.98)] shadow-[0_14px_36px_rgba(45,33,24,0.12)] backdrop-blur-xl">
              {menuSections.map((section, index) => (
                <div
                  key={section.title}
                  className={`${index > 0 ? 'border-t border-[rgba(112,94,79,0.08)]' : ''} px-2 py-2`}
                >
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9A8E82]">
                    {section.title}
                  </div>
                  <div className="flex flex-col">
                    {section.items.map((item) => (
                      <button
                        key={`${section.title}-${item.label}`}
                        type="button"
                        onClick={() => {
                          setAppMenuOpen(false)
                          item.action()
                        }}
                        className="rounded-[10px] px-2 py-1.5 text-left text-[12px] text-[#433A32] transition-colors hover:bg-[rgba(244,239,231,0.9)]"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ToolbarButton
          icon={sidebarOpen ? 'left_panel_close' : 'left_panel_open'}
          label={sidebarOpen ? uiText('收起侧边栏', 'Collapse sidebar') : uiText('展开侧边栏', 'Expand sidebar')}
          onClick={toggleSidebar}
        />
        <ToolbarButton
          icon="search"
          label={uiText('搜索会话', 'Search sessions')}
          onClick={revealSearch}
        />
        <ToolbarButton
          icon="arrow_back"
          label={uiText('上一个标签', 'Previous tab')}
          onClick={() => goRelative(-1)}
          disabled={activeIndex <= 0}
        />
        <ToolbarButton
          icon="arrow_forward"
          label={uiText('下一个标签', 'Next tab')}
          onClick={() => goRelative(1)}
          disabled={activeIndex < 0 || activeIndex >= tabs.length - 1}
        />
      </div>

      <div data-tauri-drag-region className="h-full flex-1" />

      <div data-no-window-drag className="h-full pr-0">
        <WindowControls />
      </div>
    </div>
  )
}

type MenuSection = {
  title: string
  items: Array<{
    label: string
    action: () => void
  }>
}

function ToolbarButton({
  icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: string
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-6 w-6 items-center justify-center rounded-[8px] text-[#7B7065] transition-colors hover:bg-[rgba(243,238,230,0.68)] hover:text-[#2E2822] disabled:cursor-not-allowed disabled:opacity-28 disabled:hover:bg-transparent disabled:hover:text-[#7B7065]"
    >
      <span
        className="material-symbols-outlined text-[15px]"
        style={{ fontVariationSettings: "'FILL' 0, 'wght' 250, 'GRAD' 0, 'opsz' 20" }}
      >
        {icon}
      </span>
    </button>
  )
}
