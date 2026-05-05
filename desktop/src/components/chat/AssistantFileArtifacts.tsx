import { useEffect, useMemo, useState } from 'react'
import { filesystemApi, type FileInfo } from '../../api/filesystem'
import { useTranslation } from '../../i18n'
import { useUIStore } from '../../stores/uiStore'

type Props = {
  content: string
  workDir?: string | null
}

type ResolvedFile = FileInfo & {
  original: string
}

const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)

const ARTIFACT_EXTENSIONS = [
  'docx',
  'doc',
  'pdf',
  'xlsx',
  'xls',
  'pptx',
  'ppt',
  'csv',
  'txt',
  'md',
  'zip',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'html',
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'mjs',
  'cjs',
  'py',
  'rs',
  'go',
  'java',
  'cs',
  'cpp',
  'c',
  'h',
  'hpp',
  'svelte',
  'vue',
  'css',
  'scss',
  'sql',
  'sh',
  'ps1',
  'toml',
  'yaml',
  'yml',
]

const EXTENSION_PATTERN = ARTIFACT_EXTENSIONS.join('|')
const INLINE_CODE_FILE_RE = new RegExp("`([^`\\r\\n]+\\.(" + EXTENSION_PATTERN + "))`", 'giu')
const MARKDOWN_LINK_FILE_RE = new RegExp(`\\[([^\\]]+\\.(${EXTENSION_PATTERN}))\\]\\(([^)]+)\\)`, 'giu')
const WINDOWS_ABSOLUTE_FILE_RE = new RegExp(
  `([A-Za-z]:[\\\\/][^\\r\\n\`"<>|*?]+?\\.(${EXTENSION_PATTERN}))(?=$|[\\s)\\]）,，。；、])`,
  'giu',
)
const PLAIN_FILE_RE = new RegExp(
  "(^|[\\s([（])((?:[A-Za-z]:[\\\\/]|\\.{1,2}[\\\\/])?[^\\s`\"'<>|*?，。；、\\]]+?\\.(" + EXTENSION_PATTERN + "))(?:$|[\\s)\\]）,，。；、])",
  'giu',
)

export function extractArtifactCandidates(content: string): string[] {
  const candidates = new Set<string>()
  const text = content.replace(/```[\s\S]*?```/g, ' ')

  for (const match of text.matchAll(INLINE_CODE_FILE_RE)) {
    addCandidate(candidates, match[1])
  }

  for (const match of text.matchAll(MARKDOWN_LINK_FILE_RE)) {
    addCandidate(candidates, match[3] || match[1])
  }

  for (const match of text.matchAll(WINDOWS_ABSOLUTE_FILE_RE)) {
    addCandidate(candidates, match[1])
  }

  for (const match of text.matchAll(PLAIN_FILE_RE)) {
    addCandidate(candidates, match[2])
  }

  return [...candidates]
}

function addCandidate(candidates: Set<string>, raw: string | undefined) {
  const cleaned = cleanCandidate(raw)
  if (!cleaned) return
  if (/^(https?|blob|data):/i.test(cleaned)) return
  candidates.add(cleaned)
}

function cleanCandidate(raw: string | undefined): string {
  let value = (raw ?? '')
    .trim()
    .replace(/^["'`([{（]+/, '')
    .replace(/["'`)\]}）?，。；;:.：、]+$/, '')
    .replace(/^\\\\\?\\/, '')

  if (!/^[A-Za-z]:[\\/]/.test(value) && /[:：]/.test(value)) {
    value = value.replace(/^.*[:：]/, '')
  }

  return value.trim()
}

function formatFileSize(size?: number): string {
  if (!Number.isFinite(size)) return ''
  const value = size ?? 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function fileIcon(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase()
  if (ext === 'pdf') return 'picture_as_pdf'
  if (ext === 'doc' || ext === 'docx') return 'description'
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return 'table'
  if (ext === 'ppt' || ext === 'pptx') return 'slideshow'
  if (ext === 'zip') return 'folder_zip'
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp') return 'image'
  return 'draft'
}

function extensionOf(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase()
  return ext ? `.${ext}` : ''
}

export function selectDisplayFiles<T extends { name: string; path: string }>(files: T[], content: string): T[] {
  if (files.length <= 1) return files

  const lower = content.toLowerCase()
  const hintedExtensions: string[] = []
  if (/(word|docx|\.doc\b|word\s*文档|文档|试卷)/i.test(content)) {
    hintedExtensions.push('.docx', '.doc')
  }
  if (/(pdf|\.pdf\b)/i.test(content)) {
    hintedExtensions.push('.pdf')
  }
  if (/(excel|spreadsheet|xlsx|\.xls\b|表格)/i.test(content)) {
    hintedExtensions.push('.xlsx', '.xls', '.csv')
  }
  if (/(powerpoint|pptx|\.ppt\b|幻灯片|演示)/i.test(content)) {
    hintedExtensions.push('.pptx', '.ppt')
  }
  if (/(zip|压缩包)/i.test(content)) {
    hintedExtensions.push('.zip')
  }

  if (hintedExtensions.length > 0) {
    const hinted = files.filter((file) => hintedExtensions.includes(extensionOf(file.name)))
    if (hinted.length > 0) return hinted
  }

  if (files.length > 6 && /(生成|created|saved|ready|download|下载|打开)/i.test(lower)) {
    const documentFiles = files.filter((file) => ['.docx', '.doc', '.pdf', '.xlsx', '.xls', '.pptx', '.ppt'].includes(extensionOf(file.name)))
    if (documentFiles.length > 0 && documentFiles.length <= 3) {
      return documentFiles
    }
  }

  return files
}

export function AssistantFileArtifacts({ content, workDir }: Props) {
  const t = useTranslation()
  const addToast = useUIStore((s) => s.addToast)
  const candidates = useMemo(() => extractArtifactCandidates(content), [content])
  const [files, setFiles] = useState<ResolvedFile[]>([])

  useEffect(() => {
    if (candidates.length === 0) {
      setFiles([])
      return
    }

    let cancelled = false
    void Promise.all(
      candidates.map(async (candidate) => {
        try {
          const info = await filesystemApi.fileInfo(candidate, workDir)
          return info.exists ? { ...info, original: candidate } : null
        } catch {
          return null
        }
      }),
    ).then((resolved) => {
      if (cancelled) return
      const unique = new Map<string, ResolvedFile>()
      for (const file of resolved) {
        if (file) unique.set(file.path, file)
      }
      setFiles([...unique.values()])
    })

    return () => {
      cancelled = true
    }
  }, [candidates, workDir])

  const displayFiles = useMemo(() => selectDisplayFiles(files, content), [files, content])

  if (displayFiles.length === 0) return null

  const openFile = async (file: ResolvedFile) => {
    try {
      await filesystemApi.openFile(file.path, workDir)
    } catch {
      addToast({ type: 'error', message: t('chat.openFileFailed') })
    }
  }

  const downloadWithBrowser = (file: ResolvedFile) => {
    const anchor = document.createElement('a')
    anchor.href = filesystemApi.fileUrl(file.path, workDir)
    anchor.download = file.name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
  }

  const downloadFile = async (file: ResolvedFile) => {
    try {
      const dialog = await import('@tauri-apps/plugin-dialog')
      const targetPath = await dialog.save({
        defaultPath: file.name,
        title: t('chat.downloadFile'),
      })
      if (!targetPath) return
      await filesystemApi.saveCopy(file.path, targetPath, workDir)
      addToast({ type: 'success', message: t('chat.downloadFileSaved') })
    } catch (error) {
      console.error('Failed to save generated file', error)
      if (isTauri) {
        addToast({ type: 'error', message: t('chat.downloadFileFailed') })
        return
      }
      try {
        downloadWithBrowser(file)
      } catch {
        addToast({ type: 'error', message: t('chat.downloadFileFailed') })
      }
    }
  }

  const copyPath = async (file: ResolvedFile) => {
    try {
      await navigator.clipboard.writeText(file.path)
      addToast({ type: 'success', message: t('chat.pathCopied') })
    } catch {
      addToast({ type: 'error', message: t('chat.copyPathFailed') })
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="text-[12px] font-medium text-[#7A7068]">{t('chat.generatedFiles')}</div>
      <div className="space-y-2">
        {displayFiles.map((file) => (
          <div
            key={file.path}
            className="flex max-w-[520px] items-center gap-3 rounded-[12px] border border-[#E7E1D8] bg-white px-3 py-2 shadow-[0_8px_22px_rgba(31,29,26,0.05)]"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F4F2ED] text-[#8F482F]">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                {fileIcon(file.name)}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-[#2B2621]">{file.name}</div>
              <div className="mt-0.5 truncate text-[11px] text-[#8A8178]">
                {formatFileSize(file.size) || file.mimeType || file.original}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void openFile(file)}
              className="h-7 rounded-[7px] bg-[#1F1D1A] px-2.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#34302B]"
            >
              {t('chat.openFile')}
            </button>
            <button
              type="button"
              onClick={() => void downloadFile(file)}
              className="h-7 rounded-[7px] border border-[#E3DED7] bg-[#F7F6F2] px-2.5 text-[12px] font-medium text-[#403A35] transition-colors hover:bg-[#EFEEEA]"
            >
              {t('chat.downloadFile')}
            </button>
            <button
              type="button"
              onClick={() => void copyPath(file)}
              className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#756B62] transition-colors hover:bg-[#F4F2ED] hover:text-[#2B2621]"
              aria-label={t('chat.copyPath')}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>content_copy</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
