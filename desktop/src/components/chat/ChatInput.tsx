import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useTranslation } from '../../i18n'
import { useChatStore } from '../../stores/chatStore'
import { SETTINGS_TAB_ID, useTabStore } from '../../stores/tabStore'
import { useSessionStore } from '../../stores/sessionStore'
import { useTeamStore } from '../../stores/teamStore'
import { useUIStore, type SettingsTab } from '../../stores/uiStore'
import { sessionsApi } from '../../api/sessions'
import { PermissionModeSelector } from '../controls/PermissionModeSelector'
import { ModelSelector } from '../controls/ModelSelector'
import type { AttachmentRef } from '../../types/chat'
import { AttachmentGallery } from './AttachmentGallery'
import { DirectoryPicker } from '../shared/DirectoryPicker'
import { FileSearchMenu, type FileSearchMenuHandle } from './FileSearchMenu'
import {
  findSlashTrigger,
  mergeSlashCommands,
  replaceSlashToken,
} from './composerUtils'
import {
  formatAttachmentSize,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
} from '../../lib/attachments'

type GitInfo = { branch: string | null; repoName: string | null; workDir: string; changedFiles: number }

type Attachment = {
  id: string
  name: string
  type: 'image' | 'file'
  path?: string
  mimeType?: string
  previewUrl?: string
  data?: string
}

export function ChatInput() {
  const t = useTranslation()
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [plusMenuOpen, setPlusMenuOpen] = useState(false)
  const [transcriptMenuOpen, setTranscriptMenuOpen] = useState(false)
  const [connectorsMenuOpen, setConnectorsMenuOpen] = useState(false)
  const [slashMenuOpen, setSlashMenuOpen] = useState(false)
  const [fileSearchOpen, setFileSearchOpen] = useState(false)
  const [atFilter, setAtFilter] = useState('')
  const [atCursorPos, setAtCursorPos] = useState(-1)
  const [slashFilter, setSlashFilter] = useState('')
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0)
  const composingRef = useRef(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const plusMenuRef = useRef<HTMLDivElement>(null)
  const transcriptMenuRef = useRef<HTMLDivElement>(null)
  const slashMenuRef = useRef<HTMLDivElement>(null)
  const fileSearchRef = useRef<FileSearchMenuHandle>(null)
  const slashItemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const { sendMessage, stopGeneration } = useChatStore()
  const transcriptView = useUIStore((s) => s.transcriptView)
  const setTranscriptView = useUIStore((s) => s.setTranscriptView)
  const setPendingSettingsTab = useUIStore((s) => s.setPendingSettingsTab)
  const addToast = useUIStore((s) => s.addToast)
  const activeTabId = useTabStore((s) => s.activeTabId)
  const openTab = useTabStore((s) => s.openTab)
  const sessionState = useChatStore((s) => activeTabId ? s.sessions[activeTabId] : undefined)
  const chatState = sessionState?.chatState ?? 'idle'
  const slashCommands = sessionState?.slashCommands ?? []
  const activeSession = useSessionStore((state) => activeTabId ? state.sessions.find((session) => session.id === activeTabId) ?? null : null)
  const memberInfo = useTeamStore((s) => activeTabId ? s.getMemberBySessionId(activeTabId) : null)
  const [gitInfo, setGitInfo] = useState<GitInfo | null>(null)
  const hasMessages = useChatStore((s) => activeTabId ? (s.sessions[activeTabId]?.messages?.length ?? 0) > 0 : false)

  const isMemberSession = !!memberInfo
  const isActive = chatState !== 'idle'
  const isWorkspaceMissing = activeSession?.workDirExists === false
  const canSubmit = !isWorkspaceMissing && (input.trim().length > 0 || (!isMemberSession && attachments.length > 0))

  useEffect(() => {
    textareaRef.current?.focus()
  }, [isActive])

  useEffect(() => {
    if (!activeTabId) {
      setGitInfo(null)
      return
    }
    if (isMemberSession) {
      setGitInfo(null)
      return
    }
    sessionsApi.getGitInfo(activeTabId).then(setGitInfo).catch(() => setGitInfo(null))
  }, [activeTabId, isMemberSession])

  useEffect(() => {
    if (!isMemberSession) return
    setAttachments([])
    setPlusMenuOpen(false)
    setTranscriptMenuOpen(false)
    setSlashMenuOpen(false)
    setFileSearchOpen(false)
  }, [isMemberSession, activeTabId])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }, [input])

  useEffect(() => {
    if (!plusMenuOpen) return
    const handleClick = (event: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(event.target as Node)) {
        setPlusMenuOpen(false)
        setConnectorsMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [plusMenuOpen])

  useEffect(() => {
    if (!transcriptMenuOpen) return
    const handleClick = (event: MouseEvent) => {
      if (transcriptMenuRef.current && !transcriptMenuRef.current.contains(event.target as Node)) {
        setTranscriptMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [transcriptMenuOpen])

  useEffect(() => {
    if (!slashMenuOpen) return
    const handleClick = (event: MouseEvent) => {
      if (
        slashMenuRef.current &&
        !slashMenuRef.current.contains(event.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(event.target as Node)
      ) {
        setSlashMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [slashMenuOpen])

  useEffect(() => {
    if (!fileSearchOpen) return
    const handleClick = (event: MouseEvent) => {
      const menu = document.getElementById('file-search-menu')
      if (
        menu &&
        !menu.contains(event.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(event.target as Node)
      ) {
        setFileSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [fileSearchOpen])

  const filteredCommands = useMemo(() => {
    const source = mergeSlashCommands(slashCommands, [])
    if (!slashFilter) return source
    const lower = slashFilter.toLowerCase()
    return source.filter((command) => (
      command.name.toLowerCase().includes(lower) ||
      command.description.toLowerCase().includes(lower)
    ))
  }, [slashCommands, slashFilter])

  useEffect(() => {
    setSlashSelectedIndex(0)
  }, [slashFilter])

  useEffect(() => {
    if (slashMenuOpen && slashItemRefs.current[slashSelectedIndex]) {
      slashItemRefs.current[slashSelectedIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [slashMenuOpen, slashSelectedIndex])

  const detectSlashTrigger = useCallback((value: string, cursorPos: number) => {
    const token = findSlashTrigger(value, cursorPos)
    if (!token) {
      setSlashMenuOpen(false)
      return
    }

    setFileSearchOpen(false)
    setSlashFilter(token.filter)
    setSlashMenuOpen(true)
  }, [])

  // Detect @ trigger (file search)
  const detectAtTrigger = useCallback((value: string, cursorPos: number) => {
    const textBeforeCursor = value.slice(0, cursorPos)
    let pos = -1

    for (let i = textBeforeCursor.length - 1; i >= 0; i--) {
      const ch = textBeforeCursor[i]!
      if (ch === '@') {
        if (i === 0 || /\s/.test(textBeforeCursor[i - 1]!)) {
          pos = i
          break
        }
        break
      }
      if (/\s/.test(ch)) {
        break
      }
    }

    if (pos < 0) {
      setFileSearchOpen(false)
      setAtFilter('')
      setAtCursorPos(-1)
      return
    }

    // Extract filter text after @
    const filter = textBeforeCursor.slice(pos + 1)
    setAtFilter(filter)
    setAtCursorPos(pos)
    setSlashMenuOpen(false)
    setFileSearchOpen(true)
  }, [])

  const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value
    if (isMemberSession) {
      setInput(value)
      return
    }
    const cursorPos = event.target.selectionStart ?? value.length
    setInput(value)
    detectSlashTrigger(value, cursorPos)
    detectAtTrigger(value, cursorPos)
  }

  const openSettingsPanel = useCallback((tab: SettingsTab) => {
    setPendingSettingsTab(tab)
    openTab(SETTINGS_TAB_ID, t('sidebar.settings'), 'settings')
    setPlusMenuOpen(false)
    setConnectorsMenuOpen(false)
  }, [openTab, setPendingSettingsTab, t])

  const appendFiles = useCallback((files: FileList | File[]) => {
    let remainingSlots = MAX_ATTACHMENTS - attachments.length
    let limitToastShown = false

    Array.from(files).forEach((file) => {
      if (remainingSlots <= 0) {
        if (!limitToastShown) {
          addToast({
            type: 'warning',
            message: t('chat.attachmentLimit', { limit: MAX_ATTACHMENTS }),
          })
          limitToastShown = true
        }
        return
      }

      if (file.size > MAX_ATTACHMENT_BYTES) {
        addToast({
          type: 'warning',
          message: t('chat.attachmentTooLarge', {
            name: file.name,
            size: formatAttachmentSize(file.size),
            limit: formatAttachmentSize(MAX_ATTACHMENT_BYTES),
          }),
        })
        return
      }

      remainingSlots -= 1
      const id = `att-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const isImage = file.type.startsWith('image/')
      const reader = new FileReader()
      reader.onload = () => {
        setAttachments((prev) => [
          ...prev,
          {
            id,
            name: file.webkitRelativePath || file.name,
            type: isImage ? 'image' : 'file',
            mimeType: file.type || undefined,
            previewUrl: isImage ? (reader.result as string) : undefined,
            data: reader.result as string,
          },
        ])
      }
      reader.readAsDataURL(file)
    })
  }, [addToast, attachments.length, t])

  const selectSlashCommand = useCallback((command: string) => {
    const el = textareaRef.current
    if (!el) return
    const cursorPos = el.selectionStart ?? input.length
    const replacement = replaceSlashToken(input, cursorPos, command)
    setInput(replacement.value)
    setSlashMenuOpen(false)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(replacement.cursorPos, replacement.cursorPos)
    })
  }, [input])

  const handleSubmit = () => {
    const text = input.trim()
    if ((!text && (!attachments.length || isMemberSession)) || isWorkspaceMissing) return

    const attachmentPayload: AttachmentRef[] = attachments.map((attachment) => ({
      type: attachment.type,
      name: attachment.name,
      path: attachment.path,
      data: attachment.data,
      mimeType: attachment.mimeType,
    }))

    const accepted = sendMessage(activeTabId!, text, attachmentPayload)
    if (!accepted) return

    setInput('')
    setAttachments([])
    setPlusMenuOpen(false)
    setSlashMenuOpen(false)
    setFileSearchOpen(false)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Ignore key events during IME composition (e.g. Chinese input method)
    if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) return

    // Route file search navigation keys to FileSearchMenu
    if (fileSearchOpen) {
      const key = event.key
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === 'Tab' || key === 'Escape') {
        event.preventDefault()
        if (key === 'Escape') {
          setFileSearchOpen(false)
          setAtFilter('')
          setAtCursorPos(-1)
          return
        }
        fileSearchRef.current?.handleKeyDown(event.nativeEvent)
        return
      }
      // Other keys (typing) should go to the textarea - let it propagate
      return
    }

    if (slashMenuOpen && filteredCommands.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setSlashSelectedIndex((prev) => (prev + 1) % filteredCommands.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setSlashSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        const selected = filteredCommands[slashSelectedIndex]
        if (selected) selectSlashCommand(selected.name)
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setSlashMenuOpen(false)
        return
      }
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSubmit()
    }
  }

  const handlePaste = (event: React.ClipboardEvent) => {
    if (isMemberSession) return
    const items = event.clipboardData?.items
    if (!items) return

    let hasImage = false
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]
      if (!item || !item.type.startsWith('image/')) continue

      hasImage = true
      event.preventDefault()
      const file = item.getAsFile()
      if (!file) continue
      if (file.size > MAX_ATTACHMENT_BYTES) {
        addToast({
          type: 'warning',
          message: t('chat.attachmentTooLarge', {
            name: file.name || 'pasted image',
            size: formatAttachmentSize(file.size),
            limit: formatAttachmentSize(MAX_ATTACHMENT_BYTES),
          }),
        })
        continue
      }
      if (attachments.length >= MAX_ATTACHMENTS) {
        addToast({
          type: 'warning',
          message: t('chat.attachmentLimit', { limit: MAX_ATTACHMENTS }),
        })
        continue
      }

      const id = `att-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const reader = new FileReader()
      reader.onload = () => {
        setAttachments((prev) => [
          ...prev,
          {
            id,
            name: `pasted-image-${Date.now()}.png`,
            type: 'image',
            mimeType: file.type || 'image/png',
            previewUrl: reader.result as string,
            data: reader.result as string,
          },
        ])
      }
      reader.readAsDataURL(file)
    }

    if (!hasImage) return
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (isMemberSession) return
    const files = event.target.files
    if (!files) return
    appendFiles(files)
    event.target.value = ''
  }

  const handleFolderSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (isMemberSession) return
    const files = event.target.files
    if (!files) return

    appendFiles(files)
    event.target.value = ''
  }

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault()
    if (isMemberSession) return
    const files = event.dataTransfer.files
    if (files.length > 0) {
      appendFiles(files)
    }
  }

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((attachment) => attachment.id !== id))
  }

  const insertSlashCommand = () => {
    if (isMemberSession) return
    const el = textareaRef.current
    const cursorPos = el?.selectionStart ?? input.length
    const replacement = replaceSlashToken(input, cursorPos, '', { trailingSpace: false })
    setInput(replacement.value)
    setPlusMenuOpen(false)
    setSlashFilter('')
    setSlashMenuOpen(true)
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(replacement.cursorPos, replacement.cursorPos)
    })
  }

  const transcriptOptions = useMemo(() => ([
    { value: 'normal' as const, label: t('chat.transcriptNormal') },
    { value: 'thinking' as const, label: t('chat.transcriptThinking') },
    { value: 'verbose' as const, label: t('chat.transcriptVerbose') },
    { value: 'summary' as const, label: t('chat.transcriptSummary') },
  ]), [t])

  return (
    <div className="bg-[#FCFBF8] px-0 pb-3 pt-2">
      <div className="cc-fluid-column cc-fluid-column--chat mx-auto">
        <div
          className={`relative border border-[#E4DDD4] bg-white transition-colors focus-within:border-[#D5CABD] ${
            hasMessages ? 'rounded-[9px] px-3 py-1.5' : 'rounded-[16px] px-4 py-3'
          }`}
          style={{ boxShadow: hasMessages ? 'none' : '0 8px 28px rgba(31, 24, 18, 0.06)' }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
        >
          {!isMemberSession && fileSearchOpen && (
            <FileSearchMenu
              ref={fileSearchRef}
              cwd={gitInfo?.workDir || activeSession?.workDir || ''}
              filter={atFilter}
              onSelect={(path, name) => {
                if (atCursorPos >= 0) {
                  const hasExistingAttachment = attachments.some((attachment) => attachment.path === path)
                  if (!hasExistingAttachment && attachments.length >= MAX_ATTACHMENTS) {
                    addToast({
                      type: 'warning',
                      message: t('chat.attachmentLimit', { limit: MAX_ATTACHMENTS }),
                    })
                    return
                  }

                  const replacementEnd = atCursorPos + 1 + atFilter.length
                  const newValue = `${input.slice(0, atCursorPos)}${name}${input.slice(replacementEnd)}`
                  const newCursorPos = atCursorPos + name.length
                  setAttachments((prev) => {
                    if (prev.some((attachment) => attachment.path === path)) return prev
                    return [
                      ...prev,
                      {
                        id: `att-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                        name,
                        type: 'file',
                        path,
                      },
                    ]
                  })
                  setInput(newValue)
                  setFileSearchOpen(false)
                  setAtFilter('')
                  setAtCursorPos(-1)
                  void textareaRef.current?.focus()
                  requestAnimationFrame(() => {
                    textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos)
                  })
                }
              }}
            />
          )}

          {!isMemberSession && slashMenuOpen && filteredCommands.length > 0 && (
            <div
              ref={slashMenuRef}
              className="absolute bottom-full left-0 right-0 z-50 mb-2 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-container-lowest)] shadow-[var(--shadow-dropdown)]"
            >
              <div className="max-h-[300px] overflow-y-auto py-1">
                {filteredCommands.map((command, index) => (
                  <button
                    key={command.name}
                    ref={(el) => { slashItemRefs.current[index] = el }}
                    onClick={() => selectSlashCommand(command.name)}
                    onMouseEnter={() => setSlashSelectedIndex(index)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                      index === slashSelectedIndex
                        ? 'bg-[var(--color-surface-hover)]'
                        : 'hover:bg-[var(--color-surface-hover)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 text-sm font-semibold text-[var(--color-text-primary)]">
                        /{command.name}
                      </span>
                    </div>
                    <span className="truncate text-right text-xs text-[var(--color-text-tertiary)]">
                      {command.description}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 border-t border-[var(--color-border)] px-4 py-2 text-xs text-[var(--color-text-tertiary)]">
                <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-surface-container-low)] px-1.5 py-0.5 font-mono text-[10px]">Up/Down</kbd>
                <span>{t('chat.navigate')}</span>
                <kbd className="ml-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-container-low)] px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd>
                <span>{t('chat.select')}</span>
                <kbd className="ml-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-container-low)] px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd>
                <span>{t('chat.dismiss')}</span>
              </div>
            </div>
          )}

          {attachments.length > 0 && (
            <div className="px-3 pt-3">
              <AttachmentGallery attachments={attachments} variant="composer" onRemove={removeAttachment} />
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => { composingRef.current = true }}
            onCompositionEnd={() => { composingRef.current = false }}
            onPaste={handlePaste}
            placeholder={
              isWorkspaceMissing
                ? t('chat.placeholderMissing')
                : isMemberSession
                  ? t('teams.memberPlaceholder')
                  : t('chat.placeholder')
            }
            disabled={isWorkspaceMissing}
            rows={1}
            className={`w-full resize-none bg-transparent py-0 text-[14px] text-[var(--color-text-primary)] outline-none placeholder:text-[#B5ACA2] disabled:opacity-50 ${
              hasMessages ? 'min-h-[24px] pr-9 leading-6' : 'min-h-[48px] leading-7'
            }`}
          />

          {hasMessages && (
            <button
              onClick={!isMemberSession && isActive ? () => stopGeneration(activeTabId!) : handleSubmit}
              disabled={!isMemberSession && isActive ? false : !canSubmit}
              title={!isMemberSession && isActive ? t('chat.stopTitle') : undefined}
              className={`absolute bottom-1.5 right-2 flex h-6 w-6 items-center justify-center rounded-[6px] border text-[#7E746A] transition-colors hover:bg-[#F4F0EA] disabled:opacity-30 ${
                !isMemberSession && isActive ? 'border-[var(--color-error)]/30 text-[var(--color-error)]' : 'border-[#DCD4C9]'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">
                {!isMemberSession && isActive ? 'stop' : 'arrow_upward'}
              </span>
            </button>
          )}
        </div>

          <div className="mt-1 flex h-6 items-center justify-between px-0.5">
            <div className="flex items-center gap-1">
              {!isMemberSession && (
                <>
                  <PermissionModeSelector />

                  <div ref={plusMenuRef} className="relative">
                    <button
                      onClick={() => {
                        setPlusMenuOpen((value) => !value)
                        setTranscriptMenuOpen(false)
                        setConnectorsMenuOpen(false)
                      }}
                      aria-label="Open composer tools"
                      className="flex h-6 w-6 items-center justify-center rounded-[6px] text-[#6F665D] transition-colors hover:bg-[#F0ECE6]"
                    >
                      <span className="material-symbols-outlined text-[15px]">add</span>
                    </button>

                    {plusMenuOpen && (
                      <div className="absolute bottom-full left-0 z-50 mb-2 w-[248px] rounded-[16px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] py-1.5 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
                        <button
                          onClick={() => {
                            fileInputRef.current?.click()
                            setPlusMenuOpen(false)
                          }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                        >
                          <span className="material-symbols-outlined text-[18px] text-[var(--color-text-secondary)]">attach_file</span>
                          <span className="text-sm text-[var(--color-text-primary)]">{t('chat.addFiles')}</span>
                        </button>
                        <button
                          onClick={() => {
                            folderInputRef.current?.click()
                            setPlusMenuOpen(false)
                          }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                        >
                          <span className="material-symbols-outlined text-[18px] text-[var(--color-text-secondary)]">folder</span>
                          <span className="text-sm text-[var(--color-text-primary)]">{t('chat.addFolder')}</span>
                        </button>
                        <button
                          onClick={insertSlashCommand}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                        >
                          <span className="w-[24px] text-center text-[18px] font-bold text-[var(--color-text-secondary)]">/</span>
                          <span className="text-sm text-[var(--color-text-primary)]">{t('chat.slashCommands')}</span>
                        </button>
                        <div
                          className="relative"
                          onMouseEnter={() => setConnectorsMenuOpen(true)}
                          onMouseLeave={() => setConnectorsMenuOpen(false)}
                        >
                          <button
                            className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                          >
                            <span className="material-symbols-outlined text-[18px] text-[var(--color-text-secondary)]">hub</span>
                            <span className="flex-1 text-sm text-[var(--color-text-primary)]">{t('chat.connectors')}</span>
                            <span className="material-symbols-outlined text-[16px] text-[var(--color-text-tertiary)]">chevron_right</span>
                          </button>

                          {connectorsMenuOpen && (
                            <div className="absolute left-full top-0 ml-1.5 w-[210px] rounded-[16px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] py-1.5 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
                              <button
                                onClick={() => openSettingsPanel('providers')}
                                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                              >
                                <span className="material-symbols-outlined text-[18px] text-[var(--color-text-secondary)]">tune</span>
                                <span className="text-sm text-[var(--color-text-primary)]">{t('chat.connectorsProviders')}</span>
                              </button>
                              <button
                                onClick={() => openSettingsPanel('adapters')}
                                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                              >
                                <span className="material-symbols-outlined text-[18px] text-[var(--color-text-secondary)]">cable</span>
                                <span className="text-sm text-[var(--color-text-primary)]">{t('chat.connectorsAdapters')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => openSettingsPanel('skills')}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#F8F7F4]"
                        >
                          <span className="material-symbols-outlined text-[18px] text-[var(--color-text-secondary)]">extension</span>
                          <span className="text-sm text-[var(--color-text-primary)]">{t('chat.addPlugins')}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div ref={transcriptMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setTranscriptMenuOpen((value) => !value)
                        setPlusMenuOpen(false)
                        setConnectorsMenuOpen(false)
                      }}
                      className="flex h-6 items-center gap-0.5 rounded-[6px] px-1.5 text-[#6F665D] transition-colors hover:bg-[#F0ECE6]"
                    >
                      <span className="material-symbols-outlined text-[14px]">notes</span>
                      <span className="material-symbols-outlined text-[12px] text-[#9B9188]">expand_more</span>
                    </button>

                    {transcriptMenuOpen && (
                      <div className="absolute bottom-full left-0 z-50 mb-2 w-[212px] rounded-[16px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] py-2 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
                        <div className="flex items-center justify-between px-4 pb-1.5">
                          <span className="text-[12px] text-[#8A7E73]">{t('chat.transcriptView')}</span>
                          <div className="flex items-center gap-1">
                            {['Ctrl', 'O'].map((chip) => (
                              <span
                                key={chip}
                                className="rounded-[5px] border border-[rgba(117,98,82,0.12)] bg-[rgba(246,242,236,0.92)] px-1.5 py-[1px] text-[10px] leading-none text-[#8C8074]"
                              >
                                {chip}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="space-y-0.5 px-2">
                          {transcriptOptions.map((option) => {
                            const isSelected = transcriptView === option.value
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => {
                                  setTranscriptView(option.value)
                                  setTranscriptMenuOpen(false)
                                }}
                                className={`flex h-8.5 w-full items-center rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
                                  isSelected
                                    ? 'bg-[rgba(244,239,232,0.92)] font-medium text-[#1F1A16]'
                                    : 'text-[#302A26] hover:bg-[rgba(246,242,236,0.88)]'
                                }`}
                              >
                                <span className="flex-1 truncate">{option.label}</span>
                                {isSelected && (
                                  <span className="material-symbols-outlined text-[15px] text-[#2C2622]">check</span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isMemberSession && <ModelSelector />}
              {!hasMessages && (
                <button
                  onClick={!isMemberSession && isActive ? () => stopGeneration(activeTabId!) : handleSubmit}
                  disabled={!isMemberSession && isActive ? false : !canSubmit}
                  title={!isMemberSession && isActive ? t('chat.stopTitle') : undefined}
                  className={`flex h-8 min-w-[96px] items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-white transition-all hover:opacity-90 disabled:opacity-30 ${
                    !isMemberSession && isActive ? 'bg-[var(--color-error)]' : 'bg-[var(--color-brand)]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {!isMemberSession && isActive ? 'stop' : 'arrow_forward'}
                  </span>
                  {!isMemberSession && isActive ? t('common.stop') : isMemberSession ? t('common.send') : t('common.run')}
                </button>
              )}
            </div>
          </div>

        <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileSelect} />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFolderSelect}
          {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
        />

        {!isMemberSession && !hasMessages && (
          <div className="mt-3 px-1">
            <DirectoryPicker
              value={gitInfo?.workDir || activeSession?.workDir || ''}
              onChange={async (newWorkDir) => {
                if (!activeTabId) return
                const oldId = activeTabId
                const { deleteSession, createSession } = useSessionStore.getState()
                const { replaceTabSession } = useTabStore.getState()
                const { disconnectSession, connectToSession } = useChatStore.getState()
                const newId = await createSession(newWorkDir)
                disconnectSession(oldId)
                replaceTabSession(oldId, newId)
                connectToSession(newId)
                deleteSession(oldId).catch(() => {})
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
