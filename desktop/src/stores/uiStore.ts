import { create } from 'zustand'

export type Toast = {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  message: string
  duration?: number
}

export type SettingsTab =
  | 'general'
  | 'account'
  | 'privacy'
  | 'billing'
  | 'usage'
  | 'capabilities'
  | 'connectors'
  | 'claudeCode'
  | 'cowork'
  | 'chrome'
  | 'desktopGeneral'
  | 'extensions'
  | 'developer'
  | 'providers'
  | 'permissions'
  | 'adapters'
  | 'agents'
  | 'skills'
  | 'computerUse'
  | 'about'
export type ThemeMode = 'light' | 'dark' | 'system'
export type FontPreset = 'anthropic' | 'sans' | 'system' | 'dyslexic'
export type TranscriptView = 'normal' | 'thinking' | 'verbose' | 'summary'

type ActiveView = 'code' | 'scheduled' | 'terminal' | 'history' | 'settings'
type ResolvedTheme = 'light' | 'dark'

const THEME_MODE_STORAGE_KEY = 'cc-haha-theme-mode'
const FONT_PRESET_STORAGE_KEY = 'cc-haha-font-preset'
const TRANSCRIPT_VIEW_STORAGE_KEY = 'cc-haha-transcript-view'

function canUseDOM() {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  return mode === 'system' ? 'light' : mode
}

function getStoredThemeMode(): ThemeMode {
  if (!canUseDOM()) return 'light'

  try {
    const stored = window.localStorage.getItem(THEME_MODE_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  } catch {
    // Ignore storage errors and fall back to defaults.
  }

  return 'light'
}

function getStoredFontPreset(): FontPreset {
  if (!canUseDOM()) return 'anthropic'

  try {
    const stored = window.localStorage.getItem(FONT_PRESET_STORAGE_KEY)
    if (stored === 'anthropic' || stored === 'sans' || stored === 'system' || stored === 'dyslexic') return stored
  } catch {
    // Ignore storage errors and fall back to defaults.
  }

  return 'anthropic'
}

function getStoredTranscriptView(): TranscriptView {
  if (!canUseDOM()) return 'thinking'

  try {
    const stored = window.localStorage.getItem(TRANSCRIPT_VIEW_STORAGE_KEY)
    if (stored === 'normal' || stored === 'thinking' || stored === 'verbose' || stored === 'summary') {
      return stored
    }
  } catch {
    // Ignore storage errors and fall back to defaults.
  }

  return 'thinking'
}

function applyAppearance(themeMode: ThemeMode, fontPreset: FontPreset): ResolvedTheme {
  const theme = resolveTheme(themeMode)

  if (canUseDOM()) {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.setAttribute('data-theme-mode', themeMode)
    document.documentElement.setAttribute('data-font', fontPreset)
  }

  return theme
}

type UIStore = {
  theme: ResolvedTheme
  themeMode: ThemeMode
  fontPreset: FontPreset
  transcriptView: TranscriptView
  sidebarOpen: boolean
  activeView: ActiveView
  pendingSettingsTab: SettingsTab | null
  activeModal: string | null
  toasts: Toast[]

  setTheme: (theme: ResolvedTheme) => void
  setThemeMode: (themeMode: ThemeMode) => void
  setFontPreset: (fontPreset: FontPreset) => void
  setTranscriptView: (view: TranscriptView) => void
  toggleTheme: () => void
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setActiveView: (view: ActiveView) => void
  setPendingSettingsTab: (tab: SettingsTab | null) => void
  openModal: (id: string) => void
  closeModal: () => void
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void
}

let toastCounter = 0
const initialThemeMode = getStoredThemeMode()
const initialFontPreset = getStoredFontPreset()
const initialTheme = applyAppearance(initialThemeMode, initialFontPreset)
const initialTranscriptView = getStoredTranscriptView()

export const useUIStore = create<UIStore>((set) => ({
  theme: initialTheme,
  themeMode: initialThemeMode,
  fontPreset: initialFontPreset,
  transcriptView: initialTranscriptView,
  sidebarOpen: true,
  activeView: 'code',
  pendingSettingsTab: null,
  activeModal: null,
  toasts: [],

  setTheme: (theme) => {
    if (canUseDOM()) {
      try {
        window.localStorage.setItem(THEME_MODE_STORAGE_KEY, theme)
      } catch {
        // Ignore storage write failures.
      }
    }
    const resolvedTheme = applyAppearance(theme, useUIStore.getState().fontPreset)
    set({ theme: resolvedTheme, themeMode: theme })
  },

  setThemeMode: (themeMode) => {
    if (canUseDOM()) {
      try {
        window.localStorage.setItem(THEME_MODE_STORAGE_KEY, themeMode)
      } catch {
        // Ignore storage write failures.
      }
    }
    const resolvedTheme = applyAppearance(themeMode, useUIStore.getState().fontPreset)
    set({ theme: resolvedTheme, themeMode })
  },

  setFontPreset: (fontPreset) => {
    if (canUseDOM()) {
      try {
        window.localStorage.setItem(FONT_PRESET_STORAGE_KEY, fontPreset)
      } catch {
        // Ignore storage write failures.
      }
    }
    const resolvedTheme = applyAppearance(useUIStore.getState().themeMode, fontPreset)
    set({ fontPreset, theme: resolvedTheme })
  },

  setTranscriptView: (transcriptView) => {
    if (canUseDOM()) {
      try {
        window.localStorage.setItem(TRANSCRIPT_VIEW_STORAGE_KEY, transcriptView)
      } catch {
        // Ignore storage write failures.
      }
    }
    set({ transcriptView })
  },

  toggleTheme: () => {
    set((state) => {
      const next = state.theme === 'light' ? 'dark' : 'light'
      if (canUseDOM()) {
        try {
          window.localStorage.setItem(THEME_MODE_STORAGE_KEY, next)
        } catch {
          // Ignore storage write failures.
        }
      }
      const resolvedTheme = applyAppearance(next, state.fontPreset)
      return { theme: resolvedTheme, themeMode: next }
    })
  },

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setActiveView: (view) => set({ activeView: view }),
  setPendingSettingsTab: (tab) => set({ pendingSettingsTab: tab }),
  openModal: (id) => set({ activeModal: id }),
  closeModal: () => set({ activeModal: null }),

  addToast: (toast) => {
    const id = `toast-${++toastCounter}`
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }))
    // Auto-remove after duration
    const duration = toast.duration ?? 4000
    if (duration > 0) {
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
      }, duration)
    }
  },

  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

if (typeof window !== 'undefined') {
  if (typeof window.matchMedia !== 'function') {
    // Test environments like jsdom may not provide matchMedia.
    // Skip reactive system theme syncing there.
  } else {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const legacyMediaQuery = mediaQuery as MediaQueryList & {
    addListener?: (listener: (this: MediaQueryList, event: MediaQueryListEvent) => void) => void
  }
  const syncSystemTheme = () => {
    const { themeMode, fontPreset } = useUIStore.getState()
    if (themeMode !== 'system') return
    const resolvedTheme = applyAppearance(themeMode, fontPreset)
    useUIStore.setState({ theme: resolvedTheme })
  }

  if ('addEventListener' in mediaQuery) {
    mediaQuery.addEventListener('change', syncSystemTheme)
  } else if (legacyMediaQuery.addListener) {
    legacyMediaQuery.addListener(syncSystemTheme)
  }
  }
}
