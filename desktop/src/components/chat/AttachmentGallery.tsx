import { useMemo, useState } from 'react'
import { filesystemApi } from '../../api/filesystem'
import { useTranslation } from '../../i18n'
import { useUIStore } from '../../stores/uiStore'
import { ImageGalleryModal } from './ImageGalleryModal'

const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)

export type AttachmentPreview = {
  id?: string
  type: 'image' | 'file'
  name: string
  path?: string
  data?: string
  mimeType?: string
  previewUrl?: string
}

type Props = {
  attachments: AttachmentPreview[]
  variant?: 'composer' | 'message'
  onRemove?: (id: string) => void
}

export function AttachmentGallery({ attachments, variant = 'message', onRemove }: Props) {
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null)
  const t = useTranslation()
  const addToast = useUIStore((s) => s.addToast)

  const images = useMemo(
    () =>
      attachments
        .filter((attachment) => attachment.type === 'image' && (attachment.previewUrl || attachment.data))
        .map((attachment) => ({
          src: attachment.previewUrl || attachment.data || '',
          name: attachment.name,
        })),
    [attachments],
  )

  if (attachments.length === 0) return null

  const isComposer = variant === 'composer'

  const openFile = async (attachment: AttachmentPreview) => {
    if (!attachment.path) return
    try {
      await filesystemApi.openFile(attachment.path)
    } catch {
      addToast({ type: 'error', message: t('chat.openFileFailed') })
    }
  }

  const downloadWithBrowser = (attachment: AttachmentPreview) => {
    if (!attachment.path) return
    const anchor = document.createElement('a')
    anchor.href = filesystemApi.fileUrl(attachment.path)
    anchor.download = attachment.name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
  }

  const downloadFile = async (attachment: AttachmentPreview) => {
    if (!attachment.path) return
    try {
      const dialog = await import('@tauri-apps/plugin-dialog')
      const targetPath = await dialog.save({
        defaultPath: attachment.name,
        title: t('chat.downloadFile'),
      })
      if (!targetPath) return
      await filesystemApi.saveCopy(attachment.path, targetPath)
      addToast({ type: 'success', message: t('chat.downloadFileSaved') })
    } catch (error) {
      console.error('Failed to save attachment', error)
      if (isTauri) {
        addToast({ type: 'error', message: t('chat.downloadFileFailed') })
        return
      }
      try {
        downloadWithBrowser(attachment)
      } catch {
        addToast({ type: 'error', message: t('chat.downloadFileFailed') })
      }
    }
  }

  const copyPath = async (attachment: AttachmentPreview) => {
    if (!attachment.path) return
    try {
      await navigator.clipboard.writeText(attachment.path)
      addToast({ type: 'success', message: t('chat.pathCopied') })
    } catch {
      addToast({ type: 'error', message: t('chat.copyPathFailed') })
    }
  }

  return (
    <>
      <div className={isComposer ? 'flex flex-wrap items-center gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
        {attachments.map((attachment, index) => {
          if (attachment.type === 'image' && (attachment.previewUrl || attachment.data)) {
            const src = attachment.previewUrl || attachment.data || ''
            return (
              <div
                key={attachment.id || `${attachment.name}-${index}`}
                className={isComposer ? 'group relative' : ''}
              >
                <button
                  type="button"
                  onClick={() => setActiveImageIndex(images.findIndex((image) => image.src === src))}
                  className={
                    isComposer
                      ? 'overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-container-low)]'
                      : 'overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-container-low)] text-left shadow-sm transition-transform hover:scale-[1.01]'
                  }
                >
                  <img
                    src={src}
                    alt={attachment.name}
                    className={
                      isComposer
                        ? 'h-16 w-16 object-cover'
                        : 'max-h-[340px] w-full max-w-[360px] object-cover'
                    }
                  />
                </button>
                {onRemove && attachment.id && (
                  <button
                    type="button"
                    onClick={() => onRemove(attachment.id!)}
                    className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-error)] text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100"
                    aria-label={`Remove ${attachment.name}`}
                  >
                    ×
                  </button>
                )}
              </div>
            )
          }

          return (
            <div
              key={attachment.id || `${attachment.name}-${index}`}
              className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-container-low)] px-3 py-2 text-xs text-[var(--color-text-secondary)]"
            >
              <span className="material-symbols-outlined text-[14px]">attach_file</span>
              <span className="max-w-[220px] truncate">{attachment.name}</span>
              {!isComposer && attachment.path && (
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void openFile(attachment)}
                    className="rounded-[7px] px-2 py-1 text-[11px] font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
                  >
                    {t('chat.openFile')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void downloadFile(attachment)}
                    className="rounded-[7px] px-2 py-1 text-[11px] font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
                  >
                    {t('chat.downloadFile')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyPath(attachment)}
                    className="flex h-6 w-6 items-center justify-center rounded-[7px] text-[var(--color-text-tertiary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
                    aria-label={t('chat.copyPath')}
                  >
                    <span className="material-symbols-outlined text-[14px]">content_copy</span>
                  </button>
                </div>
              )}
              {onRemove && attachment.id && (
                <button
                  type="button"
                  onClick={() => onRemove(attachment.id!)}
                  className="ml-1 text-[var(--color-text-tertiary)] transition-colors hover:text-[var(--color-error)]"
                  aria-label={`Remove ${attachment.name}`}
                >
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              )}
            </div>
          )
        })}
      </div>

      {activeImageIndex !== null && activeImageIndex >= 0 && (
        <ImageGalleryModal
          open={activeImageIndex !== null}
          images={images}
          activeIndex={activeImageIndex}
          onClose={() => setActiveImageIndex(null)}
          onSelect={setActiveImageIndex}
        />
      )}
    </>
  )
}
