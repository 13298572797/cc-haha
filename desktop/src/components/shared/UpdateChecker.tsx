import { useEffect, useState } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { useTranslation } from '../../i18n'

type UpdateInfo = {
  version: string
  downloading: boolean
  progress: number
}

let isTauri = false
try {
  isTauri = '__TAURI_INTERNALS__' in window
} catch {
  // not in Tauri
}

export function UpdateChecker() {
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const addToast = useUIStore((s) => s.addToast)
  const t = useTranslation()

  useEffect(() => {
    if (!isTauri) return

    const checkForUpdate = async () => {
      try {
        const { check } = await import('@tauri-apps/plugin-updater')
        const available = await check()
        if (available) {
          setUpdate({ version: available.version, downloading: false, progress: 0 })
        }
      } catch {
        // Updater not configured or no network — silently ignore
      }
    }

    // Check after a short delay so UI loads first
    const timer = setTimeout(checkForUpdate, 5000)
    return () => clearTimeout(timer)
  }, [])

  if (!update || !isTauri) return null

  const handleUpdate = async () => {
    try {
      const { check } = await import('@tauri-apps/plugin-updater')
      const { relaunch } = await import('@tauri-apps/plugin-process')
      const available = await check()
      if (!available) return

      setUpdate((u) => u && { ...u, downloading: true })

      await available.downloadAndInstall((event) => {
        if (event.event === 'Started' && event.data.contentLength) {
          setUpdate((u) => u && { ...u, progress: 0 })
        } else if (event.event === 'Progress') {
          setUpdate((u) => {
            if (!u) return u
            return { ...u, progress: Math.min(u.progress + (event.data.chunkLength ?? 0), 100) }
          })
        } else if (event.event === 'Finished') {
          setUpdate((u) => u && { ...u, progress: 100 })
        }
      })

      await relaunch()
    } catch (err) {
      addToast({
        type: 'error',
        message: t('update.failed', { error: err instanceof Error ? err.message : String(err) }),
      })
      setUpdate((u) => u && { ...u, downloading: false })
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[200] max-w-[220px]">
      <div className="rounded-2xl border border-[rgba(131,111,94,0.14)] bg-[rgba(255,255,255,0.82)] p-3 shadow-[0_14px_34px_rgba(44,33,24,0.08)] backdrop-blur-xl">
        <p className="text-[13px] font-medium text-[var(--color-text-primary)]">
          {t('update.available', { version: update.version })}
        </p>
        {update.downloading ? (
          <div className="mt-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-[rgba(88,71,57,0.08)]">
              <div
                className="h-full bg-[var(--color-text-accent)] transition-all duration-300"
                style={{ width: `${Math.min(update.progress, 100)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">{t('update.downloading')}</p>
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={handleUpdate}
              className="rounded-full bg-[var(--color-text-accent)] px-3 py-1.5 text-[11px] font-medium text-white transition-opacity hover:opacity-90"
            >
              {t('update.now')}
            </button>
            <button
              onClick={() => setUpdate(null)}
              className="px-2 py-1 text-[11px] text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              {t('update.later')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
