import { useEffect, useRef, useState } from 'react'
import { useSettingsStore } from '../../stores/settingsStore'
import { useTranslation } from '../../i18n'
import type { EffortLevel } from '../../types/settings'

type Props = {
  value?: string
  onChange?: (modelId: string) => void
}

export function ModelSelector({ value, onChange }: Props = {}) {
  const t = useTranslation()
  const locale = useSettingsStore((s) => s.locale)
  const { currentModel: storeModel, availableModels, effortLevel, setModel, setEffort, fetchAll, isLoading } = useSettingsStore()
  const [open, setOpen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const effortOptions: { value: EffortLevel; label: string }[] = [
    { value: 'low', label: t('settings.general.effort.low') },
    { value: 'medium', label: t('settings.general.effort.medium') },
    { value: 'high', label: t('settings.general.effort.high') },
    { value: 'max', label: t('settings.general.effort.max') },
  ]

  const isControlled = value !== undefined
  const configuredModels = availableModels.filter((model, index, models) => {
    const id = model.id.trim()
    return id && models.findIndex((item) => item.id === id) === index
  })
  const selectedModel = isControlled
    ? configuredModels.find((m) => m.id === value) || null
    : configuredModels.find((m) => m.id === storeModel?.id) ?? configuredModels[0] ?? null
  const selectedEffortLabel = effortOptions.find((option) => option.value === effortLevel)?.label ?? effortLevel
  const isMenuRefreshing = open && (isRefreshing || isLoading)
  const triggerLabel = isControlled
    ? (selectedModel?.name ?? t('model.selectModel'))
    : `${selectedModel?.name ?? t('model.selectModel')} · ${selectedEffortLabel}`
  const labels = {
    models: locale === 'zh' ? '模型' : 'Models',
    effort: locale === 'zh' ? '强度' : 'Effort',
  }

  useEffect(() => {
    if (!open) return

    const handleClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((value) => {
            const nextOpen = !value
            if (nextOpen) {
              setIsRefreshing(true)
              void fetchAll().finally(() => setIsRefreshing(false))
            }
            return nextOpen
          })
        }}
        className="flex h-6 items-center gap-1 rounded-[6px] bg-transparent px-1.5 text-[12px] font-medium text-[#5F5851] transition-colors hover:bg-[#F0ECE6]"
      >
        <span>{triggerLabel}</span>
        <span className="material-symbols-outlined text-[12px] text-[#9B9188]">expand_more</span>
      </button>

      {open && (
        <div className="absolute bottom-full right-0 z-50 mb-2 w-[228px] rounded-[16px] border border-[rgba(117,98,82,0.14)] bg-[rgba(255,255,255,0.985)] p-2 shadow-[0_16px_36px_rgba(49,39,28,0.12),0_3px_10px_rgba(49,39,28,0.08)] backdrop-blur-sm">
          <div className="pb-1">
            <MenuSectionHeader label={labels.models} chips={['⇧', 'Ctrl']} />
            <div className="space-y-0.5">
              {isMenuRefreshing && (
                <div className="px-2.5 py-2 text-[13px] text-[#9B9188]">
                  {locale === 'zh' ? '正在加载模型...' : 'Loading models...'}
                </div>
              )}
              {!isMenuRefreshing && configuredModels.length === 0 && (
                <div className="px-2.5 py-2 text-[13px] text-[#9B9188]">
                  {locale === 'zh' ? '暂无已添加模型' : 'No configured models'}
                </div>
              )}
              {!isMenuRefreshing && configuredModels.map((model, index) => {
                const isSelected = model.id === selectedModel?.id
                const shortcut = index < 9 ? String(index + 1) : null

                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => {
                      if (isControlled) {
                        onChange?.(model.id)
                      } else {
                        setModel(model.id)
                      }
                      setOpen(false)
                    }}
                    className={`flex h-8.5 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[13px] transition-colors ${
                      isSelected
                        ? 'bg-[rgba(244,239,232,0.92)] font-medium text-[#1F1A16]'
                        : 'text-[#302A26] hover:bg-[rgba(246,242,236,0.88)]'
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{model.name}</span>
                    {isSelected ? (
                      <span className="material-symbols-outlined text-[15px] text-[#2C2622]">check</span>
                    ) : (
                      shortcut && <span className="text-[12px] text-[#9B8E83]">{shortcut}</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {!isControlled && (
            <div className="border-t border-[rgba(117,98,82,0.12)] pt-2">
              <MenuSectionHeader label={labels.effort} chips={['⇧', 'Ctrl', 'E']} />
              <div className="space-y-0.5">
                {effortOptions.map((option) => {
                  const isSelected = option.value === effortLevel

                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setEffort(option.value)
                        setOpen(false)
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
      )}
    </div>
  )
}

function MenuSectionHeader({ label, chips }: { label: string; chips: string[] }) {
  return (
    <div className="flex items-center justify-between px-2.5 pb-1.5 text-[12px] text-[#8A7E73]">
      <span>{label}</span>
      <div className="flex items-center gap-1">
        {chips.map((chip) => (
          <span
            key={chip}
            className="rounded-[5px] border border-[rgba(117,98,82,0.12)] bg-[rgba(246,242,236,0.92)] px-1.5 py-[1px] text-[10px] leading-none text-[#8C8074]"
          >
            {chip}
          </span>
        ))}
      </div>
    </div>
  )
}
