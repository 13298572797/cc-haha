import { useState, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useSettingsStore } from '../stores/settingsStore'
import { useProviderStore } from '../stores/providerStore'
import { useTranslation } from '../i18n'
import { Modal } from '../components/shared/Modal'
import { Input } from '../components/shared/Input'
import { Button } from '../components/shared/Button'
import type { PermissionMode, EffortLevel } from '../types/settings'
import type { Locale } from '../i18n'
import { PROVIDER_PRESETS } from '../config/providerPresets'
import type { ProviderPreset } from '../config/providerPresets'
import type { SavedProvider, UpdateProviderInput, ProviderTestResult, ModelMapping, ApiFormat } from '../types/provider'
import { AdapterSettings } from './AdapterSettings'
import { useAgentStore } from '../stores/agentStore'
import { useSessionStore } from '../stores/sessionStore'
import type { AgentDefinition, AgentSource } from '../api/agents'
import { MarkdownRenderer } from '../components/markdown/MarkdownRenderer'
import { useSkillStore } from '../stores/skillStore'
import { SkillList } from '../components/skills/SkillList'
import { SkillDetail } from '../components/skills/SkillDetail'
import { ComputerUseSettings } from './ComputerUseSettings'
import { useUIStore, type FontPreset, type SettingsTab, type ThemeMode } from '../stores/uiStore'
import { SETTINGS_TAB_ID, useTabStore } from '../stores/tabStore'

export function Settings() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general')
  const pendingSettingsTab = useUIStore((s) => s.pendingSettingsTab)
  const closeTab = useTabStore((s) => s.closeTab)
  const locale = useSettingsStore((s) => s.locale)
  const t = useTranslation()
  const navGroups = getSettingsNavigation(locale, t)
  const visibleTabs = useMemo(
    () => new Set(navGroups.flatMap((group) => group.items.map((item) => item.tab))),
    [navGroups],
  )

  useEffect(() => {
    if (!pendingSettingsTab) return
    setActiveTab(visibleTabs.has(pendingSettingsTab) ? pendingSettingsTab : 'general')
    useUIStore.getState().setPendingSettingsTab(null)
  }, [pendingSettingsTab, visibleTabs])

  useEffect(() => {
    if (!visibleTabs.has(activeTab)) {
      setActiveTab('general')
    }
  }, [activeTab, visibleTabs])

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#FCFBF8] text-[#1F1A17]">
      <header className="flex h-[46px] flex-shrink-0 items-center border-b border-[rgba(112,94,79,0.16)] px-[104px]">
        <button
          type="button"
          aria-label={locale === 'zh' ? '返回' : 'Back'}
          onClick={() => closeTab(SETTINGS_TAB_ID)}
          className="mr-2 flex h-7 w-7 items-center justify-center rounded-[8px] text-[#6E655C] transition-colors hover:bg-[rgba(243,238,230,0.82)] hover:text-[#2C2722]"
        >
          <span
            className="material-symbols-outlined text-[17px]"
            style={{ fontVariationSettings: "'FILL' 0, 'wght' 260, 'GRAD' 0, 'opsz' 20" }}
          >
            arrow_back
          </span>
        </button>
        <h1 className="text-[15px] font-medium tracking-[-0.01em] text-[#2C2722]">
          {t('settings.title')}
        </h1>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <nav className="w-[250px] flex-shrink-0 overflow-y-auto border-r border-[rgba(112,94,79,0.08)] px-5 py-6">
          <div className="flex flex-col gap-6">
            {navGroups.map((group) => (
              <div key={group.title ?? 'primary'} className="space-y-1">
                {group.title && (
                  <div className="px-3 pb-1.5 text-[12px] font-medium text-[#9A9188]">
                    {group.title}
                  </div>
                )}
                {group.items.map((item) => (
                  <TabButton
                    key={item.tab}
                    label={item.label}
                    badge={item.badge}
                    active={activeTab === item.tab}
                    onClick={() => setActiveTab(item.tab)}
                  />
                ))}
              </div>
            ))}
          </div>
        </nav>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[760px] px-8 py-7">
            {activeTab === 'providers' && <ProviderSettings />}
            {activeTab === 'permissions' && <PermissionSettings />}
            {activeTab === 'general' && <GeneralSettings />}
            {activeTab === 'account' && <AccountSettings />}
            {activeTab === 'privacy' && <PrivacySettings />}
            {activeTab === 'billing' && <BillingSettings />}
            {activeTab === 'usage' && <UsageSettings />}
            {activeTab === 'capabilities' && <CapabilitiesSettings />}
            {activeTab === 'connectors' && <ConnectorsSettings onOpenTab={setActiveTab} />}
            {activeTab === 'claudeCode' && <ClaudeCodeSettings onOpenTab={setActiveTab} />}
            {activeTab === 'cowork' && <CoworkSettings />}
            {activeTab === 'chrome' && <ChromeSettings />}
            {activeTab === 'desktopGeneral' && <DesktopGeneralSettings onOpenTab={setActiveTab} />}
            {activeTab === 'extensions' && <ExtensionsSettings onOpenTab={setActiveTab} />}
            {activeTab === 'developer' && <DeveloperSettings onOpenTab={setActiveTab} />}
            {activeTab === 'adapters' && <AdapterSettings />}
            {activeTab === 'agents' && <AgentsSettings />}
            {activeTab === 'skills' && <SkillSettings />}
            {activeTab === 'computerUse' && <ComputerUseSettings />}
            {activeTab === 'about' && <AboutSettings />}
          </div>
        </div>
      </div>
    </div>
  )
}

type SettingsNavGroup = {
  title?: string
  items: Array<{ tab: SettingsTab; label: string; badge?: string }>
}

function getSettingsNavigation(locale: Locale, t: ReturnType<typeof useTranslation>): SettingsNavGroup[] {
  void locale
  return [
    {
      items: [
        { tab: 'general', label: t('settings.tab.general') },
        { tab: 'usage', label: t('settings.tab.usage') },
        { tab: 'claudeCode', label: t('settings.tab.claudeCode') },
      ],
    },
    {
      title: t('settings.group.desktopApp'),
      items: [
        { tab: 'providers', label: t('settings.tab.providers') },
        { tab: 'permissions', label: t('settings.tab.permissions') },
        { tab: 'agents', label: t('settings.tab.agents') },
        { tab: 'skills', label: t('settings.tab.skills') },
        { tab: 'adapters', label: t('settings.tab.adapters') },
        { tab: 'computerUse', label: t('settings.tab.computerUse'), badge: 'Beta' },
        { tab: 'about', label: t('settings.tab.about') },
      ],
    },
  ]
}

function TabButton({ label, badge, active, onClick }: { label: string; badge?: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-9 w-full items-center justify-between rounded-[8px] px-3 text-left text-[15px] transition-colors ${
        active
          ? 'bg-[#EEECE7] text-[#2C2722]'
          : 'text-[#3F3832] hover:bg-[rgba(238,236,231,0.55)]'
      }`}
    >
      <span className="truncate">{label}</span>
      {badge && (
        <span className="ml-2 rounded-[5px] bg-[#E8E5DE] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.02em] text-[#766D63]">
          {badge}
        </span>
      )}
    </button>
  )
}

// ─── Provider Settings ──────────────────────────────────────

function ProviderSettings() {
  const { providers, activeId, isLoading, fetchProviders, deleteProvider, activateProvider, testProvider } = useProviderStore()
  const fetchSettings = useSettingsStore((s) => s.fetchAll)
  const t = useTranslation()
  const [editingProvider, setEditingProvider] = useState<SavedProvider | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [testResults, setTestResults] = useState<Record<string, { loading: boolean; result?: ProviderTestResult }>>({})

  useEffect(() => { fetchProviders() }, [fetchProviders])

  const handleDelete = async (provider: SavedProvider) => {
    if (activeId === provider.id) return
    if (!window.confirm(t('settings.providers.confirmDelete', { name: provider.name }))) return
    await deleteProvider(provider.id).catch(console.error)
  }

  const handleTest = async (provider: SavedProvider) => {
    setTestResults((r) => ({ ...r, [provider.id]: { loading: true } }))
    try {
      const result = await testProvider(provider.id)
      setTestResults((r) => ({ ...r, [provider.id]: { loading: false, result } }))
    } catch {
      setTestResults((r) => ({ ...r, [provider.id]: { loading: false, result: { connectivity: { success: false, latencyMs: 0, error: t('settings.providers.requestFailed') } } } }))
    }
  }

  const handleActivate = async (id: string) => {
    await activateProvider(id)
    await fetchSettings()
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">{t('settings.providers.title')}</h2>
          <p className="text-sm text-[var(--color-text-tertiary)] mt-0.5">{t('settings.providers.description')}</p>
        </div>
        <Button size="sm" onClick={() => setShowCreateModal(true)}>
          <span className="material-symbols-outlined text-[16px]">add</span>
          {t('settings.providers.addProvider')}
        </Button>
      </div>

      {/* Saved providers */}
      {isLoading && providers.length === 0 ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin w-5 h-5 border-2 border-[var(--color-brand)] border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {providers.map((provider) => {
            const isActive = activeId === provider.id
            const test = testResults[provider.id]
            const preset = PROVIDER_PRESETS.find((p) => p.id === provider.presetId)
            return (
              <div
                key={provider.id}
                className={`relative flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all group ${
                  isActive
                    ? 'border-[var(--color-brand)] bg-[var(--color-primary-fixed)]'
                    : 'border-[var(--color-border)] hover:border-[var(--color-border-focus)]'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${isActive ? 'bg-[var(--color-success)]' : 'bg-[var(--color-text-tertiary)]'}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate">{provider.name}</span>
                    {preset && preset.id !== 'custom' && (
                      <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-[var(--color-surface-container-high)] text-[var(--color-text-tertiary)] leading-none">{preset.name}</span>
                    )}
                    {provider.apiFormat && provider.apiFormat !== 'anthropic' && (
                      <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-[var(--color-surface-container-high)] text-[var(--color-warning)] leading-none">
                        {provider.apiFormat === 'openai_chat' ? 'OpenAI Chat' : 'OpenAI Responses'}
                      </span>
                    )}
                    {isActive && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[var(--color-brand)] text-white leading-none">{t('common.active')}</span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--color-text-tertiary)] truncate mt-0.5">
                    {provider.baseUrl} &middot; {provider.models.main}
                  </div>
                  {test && !test.loading && test.result && (
                    <div className="text-xs mt-1 flex flex-col gap-0.5">
                      <span className={test.result.connectivity.success ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}>
                        {test.result.connectivity.success
                          ? t('settings.providers.connectivityOk', { latency: String(test.result.connectivity.latencyMs) })
                          : t('settings.providers.connectivityFailed', { error: test.result.connectivity.error || '' })}
                      </span>
                      {test.result.proxy && (
                        <span className={test.result.proxy.success ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}>
                          {test.result.proxy.success
                            ? t('settings.providers.proxyOk', { latency: String(test.result.proxy.latencyMs) })
                            : t('settings.providers.proxyFailed', { error: test.result.proxy.error || '' })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  {!isActive && (
                    <Button variant="ghost" size="sm" onClick={() => handleActivate(provider.id)}>{t('settings.providers.activate')}</Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => handleTest(provider)} loading={test?.loading}>{t('settings.providers.test')}</Button>
                  <Button variant="ghost" size="sm" onClick={() => setEditingProvider(provider)}>{t('settings.providers.edit')}</Button>
                  {!isActive && (
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(provider)} className="text-[var(--color-error)] hover:text-[var(--color-error)]">{t('common.delete')}</Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Create Modal — conditionally rendered so state resets on close */}
      {showCreateModal && (
        <ProviderFormModal open={true} onClose={() => setShowCreateModal(false)} mode="create" />
      )}

      {/* Edit Modal */}
      {editingProvider && (
        <ProviderFormModal key={editingProvider.id} open={true} onClose={() => setEditingProvider(null)} mode="edit" provider={editingProvider} />
      )}
    </div>
  )
}

// ─── Provider Form Modal ──────────────────────────────────────

type ProviderFormProps = {
  open: boolean
  onClose: () => void
  mode: 'create' | 'edit'
  provider?: SavedProvider
}

function requirePreset(preset: ProviderPreset | undefined): ProviderPreset {
  if (!preset) {
    throw new Error('Provider presets are not configured')
  }
  return preset
}

function buildClawProviderEnv(input: {
  presetId: string
  name: string
  baseUrl: string
  apiKey: string
  apiFormat: ApiFormat
  models: ModelMapping
}): Record<string, string> {
  const route = inferClawProviderRoute(input)
  const key = input.apiKey.trim()
  const baseUrl = input.baseUrl.trim()

  if (route === 'dashscope') {
    return compactEnv({
      DASHSCOPE_API_KEY: key,
      DASHSCOPE_BASE_URL: normalizeDashScopeBaseUrl(baseUrl),
    })
  }

  if (route === 'xai') {
    return compactEnv({
      XAI_API_KEY: key,
      XAI_BASE_URL: baseUrl,
    })
  }

  if (route === 'openai') {
    return compactEnv({
      OPENAI_API_KEY: key,
      OPENAI_BASE_URL: baseUrl,
    })
  }

  return compactEnv({
    ANTHROPIC_API_KEY: key,
    ANTHROPIC_BASE_URL: baseUrl,
    ANTHROPIC_MODEL: input.models.main,
    ANTHROPIC_DEFAULT_HAIKU_MODEL: input.models.haiku,
    ANTHROPIC_DEFAULT_SONNET_MODEL: input.models.sonnet,
    ANTHROPIC_DEFAULT_OPUS_MODEL: input.models.opus,
  })
}

function inferClawProviderRoute(input: {
  presetId: string
  name: string
  baseUrl: string
  apiFormat: ApiFormat
  models: ModelMapping
}): 'anthropic' | 'dashscope' | 'openai' | 'xai' {
  const mainModel = input.models.main.trim().toLowerCase()
  const hint = `${input.presetId} ${input.name} ${input.baseUrl}`.toLowerCase()

  if (isQwenModel(mainModel) || hint.includes('dashscope') || hint.includes('aliyuncs')) {
    return 'dashscope'
  }

  if (mainModel.startsWith('grok') || hint.includes('x.ai') || hint.includes('xai')) {
    return 'xai'
  }

  if (
    input.apiFormat !== 'anthropic' ||
    mainModel.startsWith('openai/') ||
    mainModel.startsWith('gpt-') ||
    hint.includes('openai') ||
    hint.includes('openrouter') ||
    hint.includes('localhost') ||
    hint.includes('127.0.0.1')
  ) {
    return 'openai'
  }

  return 'anthropic'
}

function compactEnv(input: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => typeof value === 'string' && value.trim()),
  ) as Record<string, string>
}

function isQwenModel(model: string) {
  return model.startsWith('qwen/') || model.startsWith('qwen-') || model === 'qwen-max' || model === 'qwen-plus' || model === 'qwen-turbo'
}

function normalizeDashScopeBaseUrl(rawValue: string): string {
  if (!rawValue) return rawValue
  try {
    const url = new URL(rawValue)
    if (!url.pathname.includes('/compatible-mode/')) {
      url.pathname = '/compatible-mode/v1'
      return url.toString().replace(/\/$/, '')
    }
  } catch {
    return rawValue
  }
  return rawValue
}

function pickFirstEnv(env: Record<string, string>, keys: string[]): string | undefined {
  return keys.map((key) => env[key]).find((value) => typeof value === 'string' && value.trim())
}

function ProviderFormModal({ open, onClose, mode, provider }: ProviderFormProps) {
  const { createProvider, updateProvider, testConfig } = useProviderStore()
  const fetchSettings = useSettingsStore((s) => s.fetchAll)
  const t = useTranslation()

  const availablePresets = PROVIDER_PRESETS
  const fallbackPreset = requirePreset(
    availablePresets[availablePresets.length - 1] ?? PROVIDER_PRESETS[0],
  )
  const initialPreset = requirePreset(
    provider
      ? availablePresets.find((p) => p.id === provider.presetId) ?? fallbackPreset
      : availablePresets[0] ?? fallbackPreset,
  )

  const [selectedPreset, setSelectedPreset] = useState<ProviderPreset>(initialPreset)
  const [name, setName] = useState(provider?.name ?? initialPreset.name)
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? initialPreset.baseUrl)
  const [apiFormat, setApiFormat] = useState<ApiFormat>(provider?.apiFormat ?? initialPreset.apiFormat ?? 'anthropic')
  const [apiKey, setApiKey] = useState('')
  const [notes, setNotes] = useState(provider?.notes ?? '')
  const [models, setModels] = useState<ModelMapping>(provider?.models ?? { ...initialPreset.defaultModels })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [testResult, setTestResult] = useState<ProviderTestResult | null>(null)
  const [isTesting, setIsTesting] = useState(false)
  const [settingsJson, setSettingsJson] = useState('')
  const [settingsJsonError, setSettingsJsonError] = useState<string | null>(null)
  const jsonPastedRef = useRef(false)

  // Load current settings.json and merge provider env vars
  useEffect(() => {
    // Skip if JSON was just populated by user paste
    if (jsonPastedRef.current) {
      jsonPastedRef.current = false
      return
    }
    import('../api/settings').then(({ settingsApi }) => {
      settingsApi.getUser({ includeSecrets: true }).then((settings) => {
        const envPatch = buildClawProviderEnv({
          presetId: selectedPreset.id,
          name,
          baseUrl,
          apiKey: apiKey || '(your API key)',
          apiFormat,
          models,
        })
        const merged = {
          ...settings,
          env: {
            ...((settings.env as Record<string, string>) || {}),
            ...envPatch,
          },
        }
        setSettingsJson(JSON.stringify(merged, null, 2))
      }).catch(() => {
        setSettingsJson(JSON.stringify({}, null, 2))
      })
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPreset.id])

  const handlePresetChange = (preset: ProviderPreset) => {
    setSelectedPreset(preset)
    setName(preset.name)
    setBaseUrl(preset.baseUrl)
    setApiFormat(preset.apiFormat ?? 'anthropic')
    setModels({ ...preset.defaultModels })
    setTestResult(null)
  }

  const isCustom = selectedPreset.id === 'custom'
  const canSubmit = name.trim() && baseUrl.trim() && (mode === 'edit' || apiKey.trim()) && models.main.trim() && !settingsJsonError

  const handleSubmit = async () => {
    if (!canSubmit) return
    setIsSubmitting(true)
    try {
      // Write the edited settings JSON first, then force the provider fields
      // through the exact env names that claw-code actually reads.
      if (settingsJson.trim()) {
        try {
          const parsed = JSON.parse(settingsJson)
          const currentEnv = (parsed.env as Record<string, string> | undefined) || {}
          const providerEnv = buildClawProviderEnv({
            presetId: selectedPreset.id,
            name: name.trim(),
            baseUrl: baseUrl.trim(),
            apiKey: apiKey.trim(),
            apiFormat,
            models,
          })
          const { settingsApi } = await import('../api/settings')
          await settingsApi.updateUser({
            ...parsed,
            model: models.main.trim(),
            env: {
              ...currentEnv,
              ...providerEnv,
            },
          })
        } catch {
          // JSON validation already prevents this
        }
      }

      if (mode === 'create') {
        await createProvider({
          presetId: selectedPreset.id,
          name: name.trim(),
          apiKey: apiKey.trim(),
          baseUrl: baseUrl.trim(),
          apiFormat,
          models,
          notes: notes.trim() || undefined,
        })
      } else if (provider) {
        const input: UpdateProviderInput = {
          name: name.trim(),
          baseUrl: baseUrl.trim(),
          apiFormat,
          models,
          notes: notes.trim() || undefined,
        }
        if (apiKey.trim()) input.apiKey = apiKey.trim()
        await updateProvider(provider.id, input)
      }
      await fetchSettings()
      onClose()
    } catch (err) {
      console.error('Failed to save provider:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTest = async () => {
    if (!baseUrl.trim() || !models.main.trim()) return
    setIsTesting(true)
    setTestResult(null)
    try {
      let result: ProviderTestResult
      if (mode === 'edit' && provider && !apiKey.trim()) {
        result = await useProviderStore.getState().testProvider(provider.id, {
          baseUrl: baseUrl.trim(),
          modelId: models.main.trim(),
          apiFormat,
        })
      } else {
        if (!apiKey.trim()) return
        result = await testConfig({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), modelId: models.main.trim(), apiFormat })
      }
      setTestResult(result)
    } catch {
      setTestResult({ connectivity: { success: false, latencyMs: 0, error: t('settings.providers.requestFailed') } })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create' ? t('settings.providers.addTitle') : t('settings.providers.editTitle')}
      width={720}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit} loading={isSubmitting}>
            {mode === 'create' ? t('common.add') : t('common.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Preset chips */}
        {mode === 'create' && (
          <div>
            <label className="text-sm font-medium text-[var(--color-text-primary)] mb-2 block">{t('settings.providers.preset')}</label>
            <div className="flex flex-wrap gap-2">
              {availablePresets.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handlePresetChange(preset)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all ${
                    selectedPreset.id === preset.id
                      ? 'bg-[var(--color-brand)] text-white border-[var(--color-brand)]'
                      : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-focus)]'
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <Input label={t('settings.providers.name')} required value={name} onChange={(e) => setName(e.target.value)} placeholder={t('settings.providers.namePlaceholder')} />

        <Input label={t('settings.providers.notes')} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('settings.providers.notesPlaceholder')} />

        {/* Base URL */}
        {isCustom || mode === 'edit' ? (
          <Input label={t('settings.providers.baseUrl')} required value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder={t('settings.providers.baseUrlPlaceholder')} />
        ) : (
          <div>
            <label className="text-sm font-medium text-[var(--color-text-primary)] mb-1 block">{t('settings.providers.baseUrl')}</label>
            <div className="text-xs text-[var(--color-text-tertiary)] px-3 py-2 rounded-[var(--radius-md)] bg-[var(--color-surface-container-low)] border border-[var(--color-border)]">
              {baseUrl}
            </div>
          </div>
        )}

        {/* API Format */}
        {(isCustom || mode === 'edit') ? (
          <div>
            <label className="text-sm font-medium text-[var(--color-text-primary)] mb-1 block">{t('settings.providers.apiFormat')}</label>
            <select
              value={apiFormat}
              onChange={(e) => setApiFormat(e.target.value as ApiFormat)}
              className="w-full text-sm px-3 py-2 rounded-[var(--radius-md)] bg-[var(--color-surface-container-low)] border border-[var(--color-border)] text-[var(--color-text-primary)] outline-none focus:border-[var(--color-border-focus)]"
            >
              <option value="anthropic">{t('settings.providers.apiFormatAnthropic')}</option>
              <option value="openai_chat">{t('settings.providers.apiFormatOpenaiChat')}</option>
              <option value="openai_responses">{t('settings.providers.apiFormatOpenaiResponses')}</option>
            </select>
            {apiFormat !== 'anthropic' && (
              <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1">{t('settings.providers.proxyHint')}</p>
            )}
          </div>
        ) : apiFormat !== 'anthropic' ? (
          <div>
            <label className="text-sm font-medium text-[var(--color-text-primary)] mb-1 block">{t('settings.providers.apiFormat')}</label>
            <div className="text-xs text-[var(--color-text-tertiary)] px-3 py-2 rounded-[var(--radius-md)] bg-[var(--color-surface-container-low)] border border-[var(--color-border)]">
              {apiFormat === 'openai_chat' ? t('settings.providers.apiFormatOpenaiChat') : t('settings.providers.apiFormatOpenaiResponses')}
            </div>
          </div>
        ) : null}

        <Input
          label={mode === 'edit' ? t('settings.providers.apiKeyKeep') : t('settings.providers.apiKey')}
          required={mode === 'create'}
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={mode === 'edit' ? '****' : 'sk-...'}
        />

        {/* Model Mapping */}
        <div>
          <label className="text-sm font-medium text-[var(--color-text-primary)] mb-2 block">{t('settings.providers.modelMapping')}</label>
          <div className="grid grid-cols-2 gap-2">
            <Input label={t('settings.providers.mainModel')} required value={models.main} onChange={(e) => setModels({ ...models, main: e.target.value })} placeholder="Model ID" />
            <Input label={t('settings.providers.haikuModel')} value={models.haiku} onChange={(e) => setModels({ ...models, haiku: e.target.value })} placeholder={t('settings.providers.sameAsMain')} />
            <Input label={t('settings.providers.sonnetModel')} value={models.sonnet} onChange={(e) => setModels({ ...models, sonnet: e.target.value })} placeholder={t('settings.providers.sameAsMain')} />
            <Input label={t('settings.providers.opusModel')} value={models.opus} onChange={(e) => setModels({ ...models, opus: e.target.value })} placeholder={t('settings.providers.sameAsMain')} />
          </div>
        </div>

        {/* Test connection */}
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={handleTest} loading={isTesting} disabled={!baseUrl.trim() || !models.main.trim()}>
            {t('settings.providers.testConnection')}
          </Button>
          {testResult && (
            <div className="flex flex-col gap-0.5">
              <span className={`text-xs ${testResult.connectivity.success ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}`}>
                {testResult.connectivity.success
                  ? t('settings.providers.connectivityOk', { latency: String(testResult.connectivity.latencyMs) })
                  : t('settings.providers.connectivityFailed', { error: testResult.connectivity.error || '' })}
              </span>
              {testResult.proxy && (
                <span className={`text-xs ${testResult.proxy.success ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}`}>
                  {testResult.proxy.success
                    ? t('settings.providers.proxyOk', { latency: String(testResult.proxy.latencyMs) })
                    : t('settings.providers.proxyFailed', { error: testResult.proxy.error || '' })}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Settings JSON — editable for provider env values that claw-code reads. */}
        <div>
          <label className="text-sm font-medium text-[var(--color-text-primary)] mb-2 block">{t('settings.providers.settingsJson')}</label>
          <textarea
            value={settingsJson}
            onChange={(e) => {
              const raw = e.target.value
              setSettingsJson(raw)
              try {
                const parsed = JSON.parse(raw)
                setSettingsJsonError(null)
                // Auto-fill form fields from parsed JSON env
                const env = parsed.env as Record<string, string> | undefined
                if (env) {
                  const nextBaseUrl = pickFirstEnv(env, ['DASHSCOPE_BASE_URL', 'OPENAI_BASE_URL', 'XAI_BASE_URL', 'ANTHROPIC_BASE_URL'])
                  const nextApiKey = pickFirstEnv(env, ['DASHSCOPE_API_KEY', 'OPENAI_API_KEY', 'XAI_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])
                  if (nextBaseUrl) {
                    setBaseUrl(nextBaseUrl)
                    // Auto-switch to matching preset or Custom
                    if (mode === 'create') {
                      const normalizedBaseUrl = normalizeDashScopeBaseUrl(nextBaseUrl)
                      const matchedPreset = availablePresets.find((p) => {
                        if (p.id === 'custom') return false
                        return p.baseUrl === nextBaseUrl || p.baseUrl === normalizedBaseUrl
                      })
                      const targetPreset = requirePreset(
                        matchedPreset ?? availablePresets.find((p) => p.id === 'custom'),
                      )
                      if (targetPreset.id !== selectedPreset.id) {
                        jsonPastedRef.current = true
                        setSelectedPreset(targetPreset)
                      }
                    }
                  }
                  if (nextApiKey && nextApiKey !== '(your API key)') setApiKey(nextApiKey)
                  if (env.DASHSCOPE_BASE_URL || env.OPENAI_BASE_URL || env.XAI_BASE_URL) {
                    setApiFormat('openai_chat')
                  }
                  const newModels: Partial<ModelMapping> = {}
                  if (parsed.model && typeof parsed.model === 'string') newModels.main = parsed.model
                  if (env.ANTHROPIC_MODEL) newModels.main = env.ANTHROPIC_MODEL
                  if (env.ANTHROPIC_DEFAULT_HAIKU_MODEL) newModels.haiku = env.ANTHROPIC_DEFAULT_HAIKU_MODEL
                  if (env.ANTHROPIC_DEFAULT_SONNET_MODEL) newModels.sonnet = env.ANTHROPIC_DEFAULT_SONNET_MODEL
                  if (env.ANTHROPIC_DEFAULT_OPUS_MODEL) newModels.opus = env.ANTHROPIC_DEFAULT_OPUS_MODEL
                  if (Object.keys(newModels).length > 0) {
                    setModels((prev) => ({ ...prev, ...newModels }))
                  }
                }
              } catch (err) {
                setSettingsJsonError(err instanceof Error ? err.message : 'Invalid JSON')
              }
            }}
            rows={16}
            spellCheck={false}
            className={`w-full text-xs px-3 py-3 rounded-[var(--radius-md)] bg-[var(--color-surface-container-low)] border font-mono leading-relaxed resize-y text-[var(--color-text-secondary)] outline-none ${
              settingsJsonError
                ? 'border-[var(--color-error)] focus:border-[var(--color-error)]'
                : 'border-[var(--color-border)] focus:border-[var(--color-border-focus)]'
            }`}
          />
          {settingsJsonError && (
            <p className="text-[11px] text-[var(--color-error)] mt-1">{t('settings.providers.jsonError', { error: settingsJsonError })}</p>
          )}
          <p className="text-[11px] text-[var(--color-text-tertiary)] mt-1">{t('settings.providers.settingsJsonDesc')}</p>
        </div>
      </div>
    </Modal>
  )
}


// ─── Permission Settings ──────────────────────────────────────

function PermissionSettings() {
  const { permissionMode, setPermissionMode } = useSettingsStore()
  const t = useTranslation()

  const MODES: Array<{ mode: PermissionMode; icon: string; label: string; desc: string }> = [
    { mode: 'read-only', icon: 'visibility', label: t('settings.permissions.readOnly'), desc: t('settings.permissions.readOnlyDesc') },
    { mode: 'workspace-write', icon: 'edit_note', label: t('settings.permissions.workspaceWrite'), desc: t('settings.permissions.workspaceWriteDesc') },
    { mode: 'danger-full-access', icon: 'gavel', label: t('settings.permissions.dangerFullAccess'), desc: t('settings.permissions.dangerFullAccessDesc') },
    { mode: 'prompt', icon: 'verified_user', label: t('settings.permissions.prompt'), desc: t('settings.permissions.promptDesc') },
    { mode: 'allow', icon: 'lock_open', label: t('settings.permissions.allow'), desc: t('settings.permissions.allowDesc') },
  ]

  const handleSetPermissionMode = (mode: PermissionMode) => {
    const isDangerous = mode === 'danger-full-access' || mode === 'allow'
    if (isDangerous && permissionMode !== mode && !window.confirm(t('settings.permissions.dangerConfirm'))) {
      return
    }
    void setPermissionMode(mode)
  }

  return (
    <div className="max-w-xl">
      <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-1">{t('settings.permissions.title')}</h2>
      <p className="text-sm text-[var(--color-text-tertiary)] mb-4">{t('settings.permissions.description')}</p>

      <div className="flex flex-col gap-2">
        {MODES.map(({ mode, icon, label, desc }) => {
          const isSelected = permissionMode === mode
          return (
            <button
              key={mode}
              onClick={() => handleSetPermissionMode(mode)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left ${
                isSelected
                  ? 'border-[var(--color-brand)] bg-[var(--color-primary-fixed)]'
                  : 'border-[var(--color-border)] hover:border-[var(--color-border-focus)] hover:bg-[var(--color-surface-hover)]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px] text-[var(--color-text-secondary)]">{icon}</span>
              <div className="flex-1">
                <div className="text-sm font-semibold text-[var(--color-text-primary)]">{label}</div>
                <div className="text-xs text-[var(--color-text-tertiary)]">{desc}</div>
              </div>
              {isSelected && (
                <span className="material-symbols-outlined text-[18px] text-[var(--color-brand)]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  check_circle
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ─── General Settings ──────────────────────────────────────

type LocalProfileSettings = {
  fullName: string
  callName: string
  workFunction: string
  preferences: string
}

type LocalNotificationSettings = {
  responseCompletions: boolean
  emails: boolean
  dispatchMessages: boolean
  backgroundAnimation: 'enabled' | 'auto' | 'disabled'
}

const LOCAL_PROFILE_STORAGE_KEY = 'claw-desktop-settings-profile'
const LOCAL_NOTIFICATIONS_STORAGE_KEY = 'claw-desktop-settings-notifications'

const DEFAULT_LOCAL_PROFILE: LocalProfileSettings = {
  fullName: 'csiwjk',
  callName: 'csiwjk',
  workFunction: '',
  preferences: '',
}

const DEFAULT_LOCAL_NOTIFICATIONS: LocalNotificationSettings = {
  responseCompletions: true,
  emails: false,
  dispatchMessages: false,
  backgroundAnimation: 'auto',
}

function readStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback

  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

function writeStoredJson<T>(key: string, value: T) {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore local preference write failures.
  }
}

function GeneralSettings() {
  const { effortLevel, setEffort, locale, setLocale } = useSettingsStore()
  const themeMode = useUIStore((s) => s.themeMode)
  const setThemeMode = useUIStore((s) => s.setThemeMode)
  const fontPreset = useUIStore((s) => s.fontPreset)
  const setFontPreset = useUIStore((s) => s.setFontPreset)
  const t = useTranslation()
  const isZh = locale === 'zh'
  const [profile, setProfile] = useState<LocalProfileSettings>(() => readStoredJson(LOCAL_PROFILE_STORAGE_KEY, DEFAULT_LOCAL_PROFILE))
  const [notifications, setNotifications] = useState<LocalNotificationSettings>(() => readStoredJson(LOCAL_NOTIFICATIONS_STORAGE_KEY, DEFAULT_LOCAL_NOTIFICATIONS))

  useEffect(() => {
    writeStoredJson(LOCAL_PROFILE_STORAGE_KEY, profile)
  }, [profile])

  useEffect(() => {
    writeStoredJson(LOCAL_NOTIFICATIONS_STORAGE_KEY, notifications)
  }, [notifications])

  const EFFORT_LABELS: Record<EffortLevel, string> = {
    low: t('settings.general.effort.low'),
    medium: t('settings.general.effort.medium'),
    high: t('settings.general.effort.high'),
    max: t('settings.general.effort.max'),
  }

  const LANGUAGES: Array<{ value: Locale; label: string }> = [
    { value: 'en', label: 'English' },
    { value: 'zh', label: '中文' },
  ]

  const COLOR_MODES: Array<{ value: ThemeMode; label: string; tone: 'light' | 'auto' | 'dark' }> = [
    { value: 'light', label: isZh ? '浅色' : 'Light', tone: 'light' },
    { value: 'system', label: isZh ? '跟随系统' : 'Auto', tone: 'auto' },
    { value: 'dark', label: isZh ? '深色' : 'Dark', tone: 'dark' },
  ]

  const FONT_PRESETS: Array<{ value: FontPreset; label: string }> = [
    { value: 'anthropic', label: isZh ? '默认' : 'Default' },
    { value: 'sans', label: isZh ? 'Sans' : 'Sans' },
    { value: 'system', label: isZh ? '系统' : 'System' },
    { value: 'dyslexic', label: isZh ? '易读' : 'Dyslexic friendly' },
  ]

  return (
    <div className="space-y-9">
      <SettingsSection title={isZh ? '个人资料' : 'Profile'}>
        <div className="space-y-5">
          <div className="grid grid-cols-[64px_1fr_1fr] items-end gap-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#292724] text-[18px] font-semibold text-white">
              {(profile.callName || profile.fullName || 'C').trim().slice(0, 1).toUpperCase()}
            </div>
            <SettingsTextInput
              label={isZh ? '全名' : 'Full name'}
              value={profile.fullName}
              onChange={(fullName) => setProfile((current) => ({ ...current, fullName }))}
            />
            <SettingsTextInput
              label={isZh ? '你希望 Claw 怎么称呼你？' : 'What should Claw call you?'}
              required
              value={profile.callName}
              onChange={(callName) => setProfile((current) => ({ ...current, callName }))}
            />
          </div>

          <label className="block">
            <SettingLabel>{isZh ? '哪项最符合你的工作？' : 'What best describes your work?'}</SettingLabel>
            <select
              value={profile.workFunction}
              onChange={(event) => setProfile((current) => ({ ...current, workFunction: event.target.value }))}
              className="mt-2 h-11 w-full rounded-[10px] border border-[rgba(112,94,79,0.22)] bg-[#FFFEFB] px-3 text-[15px] text-[#1F1A17] outline-none focus:border-[#2F80D8]"
            >
              <option value="">{isZh ? '选择你的工作职能' : 'Select your work function'}</option>
              <option value="engineering">{isZh ? '工程 / 开发' : 'Engineering'}</option>
              <option value="product">{isZh ? '产品 / 运营' : 'Product / operations'}</option>
              <option value="education">{isZh ? '教育 / 内容' : 'Education / content'}</option>
              <option value="other">{isZh ? '其他' : 'Other'}</option>
            </select>
          </label>

          <label className="block">
            <SettingLabel>{isZh ? 'Claw 回复时需要考虑哪些个人偏好？' : 'What personal preferences should Claw consider in responses?'}</SettingLabel>
            <p className="mt-1 text-[14px] leading-5 text-[#70675E]">
              {isZh ? '这些偏好目前只保存在本地 UI，不会自动注入 claw-code 或改变模型回复。' : 'These preferences are local UI-only notes for now and are not injected into claw-code responses.'}
            </p>
            <textarea
              value={profile.preferences}
              onChange={(event) => setProfile((current) => ({ ...current, preferences: event.target.value }))}
              placeholder={isZh ? '例如：解释新概念时，我喜欢用类比。' : 'e.g. when learning new concepts, I find analogies particularly helpful'}
              className="mt-2 min-h-[86px] w-full resize-none rounded-[10px] border border-[rgba(112,94,79,0.22)] bg-[#FFFEFB] px-3 py-3 text-[15px] leading-6 text-[#1F1A17] outline-none placeholder:text-[#A9A29A] focus:border-[#2F80D8]"
            />
          </label>
        </div>
      </SettingsSection>

      <SettingsSection title={isZh ? '通知' : 'Notifications'}>
        <div className="divide-y divide-[rgba(112,94,79,0.12)]">
          <SettingsLine
            title={isZh ? '回复完成' : 'Response completions'}
            description={isZh ? '长任务完成后提醒你；当前作为本地偏好保存，系统通知桥接后生效。' : 'Notify when long-running work completes; stored locally until native notifications are bridged.'}
            action={<ToggleSwitch checked={false} onChange={() => {}} disabled />}
          />
          <SettingsLine
            title={isZh ? '邮件通知' : 'Emails from Claw'}
            description={isZh ? '本地版未接邮件服务，保留 Claude 风格入口。' : 'Email service is not connected in this local build.'}
            action={<ToggleSwitch checked={notifications.emails} onChange={() => {}} disabled />}
          />
          <SettingsLine
            title={isZh ? 'Dispatch 消息' : 'Dispatch messages'}
            description={isZh ? '移动端推送未接入，当前不会发送远程推送。' : 'Mobile push is not bridged and no remote push will be sent.'}
            action={<ToggleSwitch checked={notifications.dispatchMessages} onChange={() => {}} disabled />}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title={isZh ? '外观' : 'Appearance'}
        description={isZh ? '调整桌面端的颜色、字体和阅读节奏。' : 'Tune the desktop color, font, and reading rhythm.'}
      >
        <div className="space-y-6">
          <div>
            <SettingLabel>{isZh ? '颜色模式' : 'Color mode'}</SettingLabel>
            <div className="mt-3 grid grid-cols-3 gap-4">
              {COLOR_MODES.map((mode) => (
                <AppearanceCard
                  key={mode.value}
                  label={mode.label}
                  selected={themeMode === mode.value}
                  onClick={() => setThemeMode(mode.value)}
                >
                  <ThemePreview tone={mode.tone} />
                </AppearanceCard>
              ))}
            </div>
          </div>

          <div>
            <SettingLabel>{isZh ? '背景动画' : 'Background animation'}</SettingLabel>
            <div className="mt-3 grid grid-cols-3 gap-4">
              {(['enabled', 'auto', 'disabled'] as LocalNotificationSettings['backgroundAnimation'][]).map((mode) => (
                <AppearanceCard
                  key={mode}
                  label={{
                    enabled: isZh ? '启用' : 'Enabled',
                    auto: isZh ? '自动' : 'Auto',
                    disabled: isZh ? '禁用' : 'Disabled',
                  }[mode]}
                  selected={notifications.backgroundAnimation === mode}
                  onClick={() => setNotifications((current) => ({ ...current, backgroundAnimation: mode }))}
                >
                  <BackgroundAnimationPreview mode={mode} />
                </AppearanceCard>
              ))}
            </div>
          </div>

          <div>
            <SettingLabel>{isZh ? '聊天字体' : 'Chat font'}</SettingLabel>
            <div className="mt-3 grid grid-cols-4 gap-4">
              {FONT_PRESETS.map((font) => (
                <AppearanceCard
                  key={font.value}
                  label={font.label}
                  selected={fontPreset === font.value}
                  onClick={() => setFontPreset(font.value)}
                >
                  <div className="flex h-[70px] items-center justify-center text-[28px] tracking-[-0.04em] text-[#3A342E]">
                    Aa
                  </div>
                </AppearanceCard>
              ))}
            </div>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('settings.general.languageTitle')}
        description={t('settings.general.languageDescription')}
      >
        <div className="grid grid-cols-2 gap-3">
          {LANGUAGES.map(({ value, label }) => (
            <SegmentButton
              key={value}
              selected={locale === value}
              onClick={() => setLocale(value)}
            >
              {label}
            </SegmentButton>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('settings.general.effortTitle')}
        description={t('settings.general.effortDescription')}
      >
        <div className="grid grid-cols-4 gap-3">
          {(['low', 'medium', 'high', 'max'] as EffortLevel[]).map((level) => (
            <SegmentButton
              key={level}
              selected={effortLevel === level}
              onClick={() => setEffort(level)}
            >
              {EFFORT_LABELS[level]}
            </SegmentButton>
          ))}
        </div>
      </SettingsSection>
    </div>
  )
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="border-b border-[rgba(112,94,79,0.16)] pb-8 last:border-b-0">
      <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1F1A17]">{title}</h2>
      {description && (
        <p className="mt-1 text-[15px] leading-6 text-[#70675E]">{description}</p>
      )}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function SettingLabel({ children }: { children: ReactNode }) {
  return <div className="text-[15px] font-medium text-[#1F1A17]">{children}</div>
}

function SettingsTextInput({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  return (
    <label className="block">
      <SettingLabel>
        {label}
        {required && <span className="ml-0.5 text-[#C95F4B]">*</span>}
      </SettingLabel>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-11 w-full rounded-[10px] border border-[rgba(112,94,79,0.22)] bg-[#FFFEFB] px-3 text-[15px] text-[#1F1A17] outline-none focus:border-[#2F80D8]"
      />
    </label>
  )
}

function SegmentButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 rounded-[10px] border px-3 text-[14px] font-medium transition-colors ${
        selected
          ? 'border-[#2F80D8] bg-[rgba(47,128,216,0.08)] text-[#1F1A17]'
          : 'border-[rgba(112,94,79,0.2)] bg-[#FFFEFB] text-[#3F3832] hover:bg-[#F4F1EA]'
      }`}
    >
      {children}
    </button>
  )
}

function AppearanceCard({
  label,
  selected,
  onClick,
  children,
}: {
  label: string
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left"
    >
      <div
        className={`overflow-hidden rounded-[10px] border bg-[#FFFEFB] transition-all ${
          selected
            ? 'border-[#2F80D8] shadow-[0_0_0_1px_rgba(47,128,216,0.18)]'
            : 'border-[rgba(112,94,79,0.18)] group-hover:border-[rgba(112,94,79,0.32)]'
        }`}
      >
        {children}
      </div>
      <div className={`mt-2 text-center text-[14px] ${selected ? 'text-[#2C2722]' : 'text-[#70675E]'}`}>
        {label}
      </div>
    </button>
  )
}

function ThemePreview({ tone }: { tone: 'light' | 'auto' | 'dark' }) {
  const isDark = tone === 'dark'
  const isAuto = tone === 'auto'
  return (
    <div className={`h-[78px] p-3 ${isDark ? 'bg-[#3E3E3A]' : 'bg-[#F8F6F1]'}`}>
      <div className="flex justify-end">
        <div className={`h-2 w-9 rounded-full ${isDark ? 'bg-[#242421]' : 'bg-[#E6E1D8]'}`} />
      </div>
      <div className="mt-5 flex items-end gap-2">
        <div className="flex-1 space-y-1.5">
          <div className={`h-1.5 w-12 rounded-full ${isDark ? 'bg-[#E7E1D6]' : 'bg-[#7B7065]'}`} />
          <div className={`h-1.5 w-8 rounded-full ${isDark ? 'bg-[#9F978E]' : 'bg-[#CFC8BC]'}`} />
        </div>
        <div className={`h-6 w-14 rounded-[5px] ${isAuto ? 'bg-[#2F3432]' : isDark ? 'bg-[#676963]' : 'bg-white'}`} />
        <div className={`h-2 w-2 rounded-full ${isDark ? 'bg-[#D76851]' : 'bg-[#D66B58]'}`} />
      </div>
    </div>
  )
}

function BackgroundAnimationPreview({ mode }: { mode: LocalNotificationSettings['backgroundAnimation'] }) {
  const dots = mode === 'disabled' ? [0.4, 0.4, 0.4] : mode === 'auto' ? [0.42, 0.78, 0.42] : [0.78, 0.78, 0.78]
  return (
    <div className="flex h-[78px] items-center justify-center bg-[#FFFEFB]">
      <div className="flex items-center gap-3">
        {dots.map((opacity, index) => (
          <span
            key={index}
            className="h-2 w-2 rounded-full bg-[#8C867E]"
            style={{ opacity }}
          />
        ))}
      </div>
    </div>
  )
}

type SettingsPanelProps = {
  onOpenTab: (tab: SettingsTab) => void
}

function uiText(locale: Locale, zh: string, en: string) {
  return locale === 'zh' ? zh : en
}

function PanelIntro({
  icon,
  title,
  description,
  action,
}: {
  icon?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-8 flex items-start justify-between gap-5">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[rgba(112,94,79,0.16)] bg-[#FFFEFB] text-[#5F574F]">
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: "'FILL' 0, 'wght' 260, 'GRAD' 0, 'opsz' 24" }}
            >
              {icon}
            </span>
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1F1A17]">{title}</h2>
          {description && <p className="mt-1 max-w-[620px] text-[15px] leading-6 text-[#70675E]">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

function ClaudeButton({
  children,
  onClick,
  tone = 'secondary',
  disabled = false,
}: {
  children: ReactNode
  onClick?: () => void
  tone?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
}) {
  const toneClass = {
    primary: 'border-[#1F1A17] bg-[#1F1A17] text-white hover:bg-[#2E2822]',
    secondary: 'border-[rgba(112,94,79,0.25)] bg-[#FFFEFB] text-[#1F1A17] hover:bg-[#F4F1EA]',
    danger: 'border-[#87827A] bg-[#87827A] text-white hover:bg-[#746F68]',
  }[tone]

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 items-center justify-center rounded-[8px] border px-4 text-[14px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${toneClass}`}
    >
      {children}
    </button>
  )
}

function SettingsLine({
  title,
  description,
  meta,
  action,
}: {
  title: string
  description?: string
  meta?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div className="min-w-0">
        <div className="text-[15px] font-medium text-[#1F1A17]">{title}</div>
        {description && <div className="mt-1 max-w-[560px] text-[14px] leading-5 text-[#70675E]">{description}</div>}
        {meta && <div className="mt-2 text-[13px] text-[#81786F]">{meta}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-[22px] w-[38px] rounded-full transition-colors disabled:opacity-45 ${
        checked ? 'bg-[#2F80D8]' : 'bg-[#DCD8D1]'
      }`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'left-[19px]' : 'left-[3px]'
        }`}
      />
    </button>
  )
}

function NoticeBox({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[12px] border border-[rgba(112,94,79,0.18)] bg-[#FFFEFB] px-4 py-3 text-[14px] leading-6 text-[#3F3832]">
      {children}
    </div>
  )
}

function AccountSettings() {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '账号', 'Account')} />
      <SettingsSection title={uiText(locale, '登录与设备', 'Sign-in and devices')}>
        <SettingsLine
          title={uiText(locale, '退出所有设备', 'Log out of all devices')}
          description={uiText(locale, '本地桌面版当前使用本机配置和 provider 凭据。', 'This local desktop build uses local settings and provider credentials.')}
          action={<ClaudeButton disabled>{uiText(locale, '退出', 'Log out')}</ClaudeButton>}
        />
        <SettingsLine
          title={uiText(locale, '组织 ID', 'Organization ID')}
          description="local-claw-desktop"
          action={<ClaudeButton disabled>{uiText(locale, '复制', 'Copy')}</ClaudeButton>}
        />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '活动会话', 'Active sessions')}>
        <div className="overflow-hidden rounded-[12px] border border-[rgba(112,94,79,0.16)]">
          {[
            ['Windows Desktop', uiText(locale, '本机', 'Local'), new Date().toLocaleString()],
            ['claw-code adapter', '127.0.0.1:3456', uiText(locale, '运行中', 'Running')],
          ].map((row) => (
            <div key={row.join('-')} className="grid grid-cols-3 gap-4 border-b border-[rgba(112,94,79,0.1)] px-4 py-3 text-[14px] last:border-b-0">
              <span className="font-medium text-[#1F1A17]">{row[0]}</span>
              <span className="text-[#70675E]">{row[1]}</span>
              <span className="text-[#70675E]">{row[2]}</span>
            </div>
          ))}
        </div>
      </SettingsSection>
    </div>
  )
}

function PrivacySettings() {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro
        icon="shield"
        title={uiText(locale, '隐私', 'Privacy')}
        description={uiText(locale, '本地版优先透明：模型服务商和 claw-code 调用链路以你配置的 provider 为准。', 'The local build is transparent: provider and claw-code behavior follow your local configuration.')}
      />
      <SettingsSection title={uiText(locale, '隐私设置', 'Privacy settings')}>
        <SettingsLine title={uiText(locale, '导出数据', 'Export data')} description={uiText(locale, '本地导出入口待接文件打包流程。', 'Local export is waiting for the file packaging bridge.')} action={<ClaudeButton disabled>{uiText(locale, '导出', 'Export data')}</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '共享聊天', 'Shared chats')} description={uiText(locale, '本地版暂未启用云端共享聊天。', 'Cloud shared chats are not enabled in this local build.')} action={<ClaudeButton disabled>{uiText(locale, '管理', 'Manage')}</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '记忆偏好', 'Memory preferences')} description={uiText(locale, '会话历史保存在本地 transcript，当前不会同步到 Claude 云端记忆。', 'Session history is stored in local transcripts and is not synced to Claude cloud memory.')} action={<ClaudeButton disabled>{uiText(locale, '管理', 'Manage')}</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '位置元数据', 'Location metadata')} description={uiText(locale, '本地版不上传位置元数据。', 'The local build does not upload location metadata.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
        <SettingsLine title={uiText(locale, '帮助改进模型', 'Help improve Claude')} description={uiText(locale, '本地版默认不把聊天和代码会话用于训练。', 'The local build does not use chats and coding sessions for training by default.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
      </SettingsSection>
    </div>
  )
}

function BillingSettings() {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '账单', 'Billing')} />
      <SettingsSection title={uiText(locale, '当前方案', 'Current plan')}>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <div className="text-[17px] font-semibold text-[#1F1A17]">{uiText(locale, '本地内部版', 'Local internal build')}</div>
            <div className="mt-1 text-[14px] text-[#70675E]">{uiText(locale, '账单不由桌面端托管，费用取决于你配置的模型服务商。', 'Billing is not managed by the desktop app and depends on your configured provider.')}</div>
          </div>
          <ClaudeButton disabled>{uiText(locale, '调整方案', 'Adjust plan')}</ClaudeButton>
        </div>
        <NoticeBox>{uiText(locale, '这里保留 Claude 风格账单入口，但当前不会向任何云端订阅系统发起请求。', 'This keeps the Claude-style billing entry, but does not call any cloud subscription system.')}</NoticeBox>
      </SettingsSection>
      <SettingsSection title={uiText(locale, '付款', 'Payment')}>
        <SettingsLine title={uiText(locale, '未提供付款方式', 'No payment method provided')} action={<ClaudeButton disabled>{uiText(locale, '更新', 'Update')}</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '可用额度', 'Credit available')} description={uiText(locale, '请在你的 provider 后台查看真实余额。', 'Check the real balance in your provider dashboard.')} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '发票', 'Invoices')}>
        <div className="grid grid-cols-4 border-b border-[rgba(112,94,79,0.14)] pb-2 text-[14px] font-medium text-[#1F1A17]">
          <span>{uiText(locale, '日期', 'Date')}</span>
          <span>{uiText(locale, '总计', 'Total')}</span>
          <span>{uiText(locale, '状态', 'Status')}</span>
          <span>{uiText(locale, '操作', 'Actions')}</span>
        </div>
        <div className="grid grid-cols-4 py-3 text-[14px] text-[#70675E]">
          <span>{new Date().toLocaleDateString()}</span>
          <span>--</span>
          <span>{uiText(locale, '本地', 'Local')}</span>
          <span className="underline decoration-[#BDB6AD]">{uiText(locale, '查看', 'View')}</span>
        </div>
      </SettingsSection>
    </div>
  )
}

function UsageSettings() {
  const { currentModel, effortLevel, activeProviderName, locale } = useSettingsStore()
  const sessions = useSessionStore((s) => s.sessions)
  const projectCount = new Set(sessions.map((session) => session.projectPath || session.workDir).filter(Boolean)).size
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '用量', 'Usage')} action={<div className="text-[15px] font-medium text-[#1F1A17]">{activeProviderName ?? 'Local provider'}</div>} />
      <SettingsSection title={uiText(locale, '本机运行状态', 'Local runtime status')}>
        <SettingsLine
          title={uiText(locale, '当前模型', 'Current model')}
          description={currentModel?.name ?? uiText(locale, '尚未从后端加载模型', 'Model has not loaded from the backend yet')}
          meta={<span className="text-[#6E655C]">{uiText(locale, '来自已激活 provider', 'From the active provider')}</span>}
        />
        <SettingsLine
          title={uiText(locale, '思考强度', 'Reasoning effort')}
          description={effortLevel}
          meta={<span className="text-[#6E655C]">{uiText(locale, '下一次 claw-code 运行生效', 'Applies to the next claw-code run')}</span>}
        />
        <SettingsLine
          title={uiText(locale, '本机会话', 'Local sessions')}
          description={uiText(locale, `${sessions.length} 个会话，覆盖 ${projectCount} 个项目`, `${sessions.length} sessions across ${projectCount} projects`)}
        />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '额外用量', 'Extra usage')}>
        <NoticeBox>
          {uiText(locale, '这里不显示假的套餐百分比。本地桌面端不托管扣费或账单，真实额度请到当前 API 服务商后台查看。', 'This page does not show fake plan percentages. The local desktop app does not manage billing; check the active API provider dashboard for real limits.')}
        </NoticeBox>
      </SettingsSection>
    </div>
  )
}

function CapabilitiesSettings() {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '能力', 'Capabilities')} />
      <SettingsSection title={uiText(locale, '记忆', 'Memory')}>
        <SettingsLine title={uiText(locale, '搜索并引用聊天', 'Search and reference chats')} description={uiText(locale, '入口已补齐；本地全文检索桥接完成前不伪装为可用。', 'Entry is present; local full-text search is not advertised as active until the bridge is complete.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
        <SettingsLine title={uiText(locale, '从聊天历史生成记忆', 'Generate memory from chat history')} description={uiText(locale, '当前保留入口，尚未写入云端记忆。', 'Entry retained; cloud memory writing is not enabled.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '工具访问', 'Tool access')}>
        <SettingsLine title={uiText(locale, '需要时加载工具', 'Load tools when needed')} description={uiText(locale, '更接近 Claude 的紧凑模式，工具不会全部预加载。', 'Keeps chats compact by loading tools only when needed.')} meta={<span className="text-[#2F80D8]">{uiText(locale, '当前推荐', 'Recommended')}</span>} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '视觉', 'Visuals')}>
        <SettingsLine title={uiText(locale, 'Artifacts', 'Artifacts')} description={uiText(locale, '对话内代码、文档和生成文件会继续以卡片/预览呈现；开关持久化待接。', 'Code, documents, and generated files render as cards/previews; toggle persistence is pending.')} action={<ToggleSwitch checked={true} onChange={() => {}} disabled />} />
        <SettingsLine title={uiText(locale, '内联可视化', 'Inline visualizations')} description={uiText(locale, 'Mermaid/图表渲染能力按消息渲染器决定，暂不提供独立开关。', 'Mermaid/chart rendering follows the message renderer and has no standalone switch yet.')} action={<ToggleSwitch checked={true} onChange={() => {}} disabled />} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '代码执行和文件创建', 'Code execution and file creation')}>
        <SettingsLine title={uiText(locale, '允许网络访问', 'Allow network egress')} description={uiText(locale, '真实权限仍由 claw-code 权限模式和审批流控制，这里不做假开关。', 'Real access is controlled by claw-code permission mode and approvals; this is not a fake control.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
      </SettingsSection>
    </div>
  )
}

function ConnectorsSettings({ onOpenTab }: SettingsPanelProps) {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro
        title={uiText(locale, '连接器', 'Connectors')}
        description={uiText(locale, '连接外部服务以提供更多上下文。当前桌面端已接本地 provider、IM adapter 和技能系统。', 'Connect services for more context. This desktop build currently bridges local providers, IM adapters, and skills.')}
        action={<ClaudeButton onClick={() => onOpenTab('adapters')}>{uiText(locale, '管理接入', 'Manage adapters')}</ClaudeButton>}
      />
      <SettingsSection title={uiText(locale, '可用连接器', 'Available connectors')}>
        <ConnectorLine name="GitHub" status={uiText(locale, '通过 claw-code / git 工具使用', 'Available through claw-code / git tools')} action={uiText(locale, '已可用', 'Available')} disabled />
        <ConnectorLine name="Figma" status={uiText(locale, '未接云端 OAuth，保留入口', 'Cloud OAuth not bridged yet')} action={uiText(locale, '配置', 'Configure')} disabled />
        <ConnectorLine name="Gmail" status={uiText(locale, '未接云端 OAuth，保留入口', 'Cloud OAuth not bridged yet')} action={uiText(locale, '连接', 'Connect')} disabled />
        <ConnectorLine name={uiText(locale, '飞书 / Telegram', 'Feishu / Telegram')} status={uiText(locale, '配置持久化和通知可用，实时 IM sidecar 未完全启用', 'Config persistence and notifications are available; realtime IM sidecar is not fully enabled')} action={uiText(locale, '配置', 'Configure')} onClick={() => onOpenTab('adapters')} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '自定义连接器', 'Custom connectors')}>
        <NoticeBox>{uiText(locale, '外部 SaaS connector 当前是 Claude 风格入口，不会伪造“已连接”。真实可用能力请看服务商、IM 接入和技能页。', 'External SaaS connectors are Claude-style entries only and will not fake a connected state. Use Providers, IM Adapters, and Skills for real capabilities.')}</NoticeBox>
      </SettingsSection>
    </div>
  )
}

function ConnectorLine({ name, status, action, onClick, disabled = false }: { name: string; status: string; action: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <SettingsLine
      title={name}
      description={status}
      action={<ClaudeButton onClick={onClick} disabled={disabled}>{action}</ClaudeButton>}
    />
  )
}

function ClaudeCodeSettings({ onOpenTab }: SettingsPanelProps) {
  const { locale, permissionMode } = useSettingsStore()
  return (
    <div className="space-y-8">
      <PanelIntro
        title="Claude Code"
        description={uiText(locale, 'Claude Code 是底座能力；桌面端只接 UI、权限、历史和设置。', 'Claude Code is the base runtime; the desktop app only bridges UI, permissions, history, and settings.')}
        action={<ClaudeButton onClick={() => onOpenTab('providers')}>{uiText(locale, '配置模型', 'Configure models')}</ClaudeButton>}
      />
      <SettingsSection title={uiText(locale, 'Claude Code 桌面设置', 'Claude Code desktop settings')}>
        <SettingsLine title={uiText(locale, '当前权限模式', 'Current permission mode')} description={String(permissionMode)} action={<ClaudeButton onClick={() => onOpenTab('permissions')}>{uiText(locale, '修改', 'Change')}</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '工作树位置', 'Worktree location')} description={uiText(locale, '目前使用项目内 claw-code 工作区，不改底座目录策略。', 'Uses the project claw-code workspace and does not change the base runtime policy.')} />
        <SettingsLine title={uiText(locale, '创建 PR', 'Create pull requests automatically')} description={uiText(locale, '保留 Claude Code on the Web 风格入口；本地版未自动接 PR 创建。', 'Claude Code on the Web style entry retained; local automatic PR creation is not bridged.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '授权令牌', 'Authorization tokens')}>
        <NoticeBox>{uiText(locale, '当前 provider API Key 存在本地 settings/provider 配置中。出于安全考虑，这里不展示密钥明文。', 'Provider API keys are stored in local settings/provider config. Secret values are not displayed here for safety.')}</NoticeBox>
      </SettingsSection>
    </div>
  )
}

function CoworkSettings() {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '协作', 'Cowork')} description={uiText(locale, '团队协作入口已补齐；本地版当前没有 Claude 云端组织协作。', 'Cowork entry is present; Claude cloud organization collaboration is not enabled in this local build.')} />
      <SettingsSection title={uiText(locale, '团队协作', 'Team collaboration')}>
        <SettingsLine title={uiText(locale, '团队成员', 'Team members')} description={uiText(locale, '本地版团队成员消息可走 claw-code，但长任务和审批仍按本地桥接能力执行。', 'Local team member messages can run through claw-code; long tasks and approvals follow local bridge capabilities.')} />
        <SettingsLine title={uiText(locale, '共享项目上下文', 'Shared project context')} description={uiText(locale, '请通过项目目录和 git 管理共享上下文。', 'Use project directories and git to share context.')} />
      </SettingsSection>
    </div>
  )
}

function ChromeSettings() {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro icon="web_asset" title={uiText(locale, 'Claude in Chrome 设置', 'Claude in Chrome settings')} />
      <SettingsSection title={uiText(locale, '默认策略', 'Default policy')}>
        <SettingsLine title={uiText(locale, '所有网站默认启用', 'Default for all sites')} description={uiText(locale, '当前桌面端未打包 Claude Chrome 扩展，这里只保留配置入口。', 'The Claude Chrome extension is not bundled in this desktop build; this is a configuration entry only.')} action={<ClaudeButton disabled>{uiText(locale, '选择默认策略', 'Select default policy')}</ClaudeButton>} />
      </SettingsSection>
    </div>
  )
}

function DesktopGeneralSettings({ onOpenTab }: SettingsPanelProps) {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '桌面端通用设置', 'General desktop settings')} />
      <SettingsSection title={uiText(locale, '桌面端', 'Desktop app')}>
        <SettingsLine title={uiText(locale, '开机启动', 'Run on startup')} description={uiText(locale, '当前未接系统开机启动注册。', 'System startup registration is not bridged yet.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
        <SettingsLine title={uiText(locale, '快速入口快捷键', 'Quick entry keyboard shortcut')} description={uiText(locale, '快捷键注册待接 Tauri 全局快捷键。', 'Global shortcut registration is waiting for the Tauri bridge.')} action={<ClaudeButton disabled>Control+Alt+Space</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '系统托盘', 'System tray')} description={uiText(locale, '托盘能力由桌面壳决定，设置持久化待接。', 'Tray support depends on the shell and setting persistence is pending.')} action={<ToggleSwitch checked={true} onChange={() => {}} disabled />} />
        <SettingsLine title={uiText(locale, '保持电脑唤醒', 'Keep computer awake')} description={uiText(locale, '让定时任务有机会长时间运行；系统唤醒桥接待接。', 'Helps scheduled tasks continue running; native wake lock is not bridged yet.')} action={<ToggleSwitch checked={false} onChange={() => {}} disabled />} />
      </SettingsSection>
      <SettingsSection title={uiText(locale, '电脑控制', 'Computer use')}>
        <SettingsLine title={uiText(locale, '允许截图和键鼠控制', 'Allow screenshots and keyboard/mouse control')} description={uiText(locale, '查看真实 Computer Use 状态、依赖和授权。', 'View real Computer Use status, dependencies, and permissions.')} action={<ClaudeButton onClick={() => onOpenTab('computerUse')}>{uiText(locale, '打开', 'Open')}</ClaudeButton>} />
        <SettingsLine title={uiText(locale, '任务结束后取消隐藏应用', 'Unhide apps when Claude finishes')} description={uiText(locale, '应用隐藏/恢复策略尚未接到系统 API。', 'App hide/restore policy is not connected to native APIs yet.')} action={<ToggleSwitch checked={true} onChange={() => {}} disabled />} />
      </SettingsSection>
    </div>
  )
}

function ExtensionsSettings({ onOpenTab }: SettingsPanelProps) {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro
        title={uiText(locale, '扩展', 'Extensions')}
        description={uiText(locale, '允许桌面端与本机应用、数据和工具交互。', 'Allow the desktop app to interact with local apps, data, and tools.')}
        action={<ClaudeButton onClick={() => onOpenTab('skills')}>{uiText(locale, '浏览技能', 'Browse skills')}</ClaudeButton>}
      />
      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[rgba(112,94,79,0.18)] bg-[#FFFEFB]">
        <span className="material-symbols-outlined text-[72px] text-[#AAA197]">extension</span>
        <ClaudeButton onClick={() => onOpenTab('skills')}>{uiText(locale, '高级设置', 'Advanced settings')}</ClaudeButton>
      </div>
    </div>
  )
}

function DeveloperSettings({ onOpenTab }: SettingsPanelProps) {
  const locale = useSettingsStore((s) => s.locale)
  return (
    <div className="space-y-8">
      <PanelIntro title={uiText(locale, '本地 MCP 服务器', 'Local MCP servers')} description={uiText(locale, '添加和管理开发中的 MCP server。', 'Add and manage MCP servers you are working on.')} />
      <div className="flex min-h-[260px] flex-col items-center justify-center rounded-[16px] border border-[rgba(112,94,79,0.16)] bg-[#FFFEFB] text-center">
        <span className="material-symbols-outlined text-[56px] text-[#7B7065]">desktop_windows</span>
        <div className="mt-3 text-[17px] font-medium text-[#1F1A17]">{uiText(locale, '尚未添加服务器', 'No servers added')}</div>
        <div className="mt-4 flex gap-3">
          <ClaudeButton tone="primary" onClick={() => onOpenTab('adapters')}>{uiText(locale, '编辑配置', 'Edit Config')}</ClaudeButton>
          <ClaudeButton onClick={() => onOpenTab('providers')}>{uiText(locale, '服务商配置', 'Provider config')}</ClaudeButton>
        </div>
      </div>
    </div>
  )
}

// ─── Agents Settings ──────────────────────────────────────

const AGENT_COLORS: Record<string, string> = {
  red: '#ef4444',
  orange: '#f97316',
  yellow: '#eab308',
  green: '#22c55e',
  blue: '#3b82f6',
  purple: '#a855f7',
  pink: '#ec4899',
  cyan: '#06b6d4',
}

const AGENT_SOURCE_ORDER: AgentSource[] = [
  'userSettings',
  'projectSettings',
  'localSettings',
  'policySettings',
  'plugin',
  'flagSettings',
  'built-in',
]

function AgentsSettings() {
  const {
    activeAgents,
    allAgents,
    isLoading,
    error,
    selectedAgent,
    fetchAgents,
    selectAgent,
  } = useAgentStore()
  const sessions = useSessionStore((s) => s.sessions)
  const activeSessionId = useSessionStore((s) => s.activeSessionId)
  const t = useTranslation()

  const activeSession = sessions.find((s) => s.id === activeSessionId)
  const currentWorkDir = activeSession?.workDir || undefined

  useEffect(() => {
    void fetchAgents(currentWorkDir)
  }, [fetchAgents, currentWorkDir])

  const groupedAgents = useMemo(() => {
    const groups: Partial<Record<AgentSource, AgentDefinition[]>> = {}
    for (const agent of allAgents) {
      ;(groups[agent.source] ??= []).push(agent)
    }
    return groups
  }, [allAgents])

  const sourceCount = AGENT_SOURCE_ORDER.filter((source) => (groupedAgents[source] ?? []).length > 0).length

  if (selectedAgent) {
    return (
      <div className="w-full min-w-0">
        <AgentDetailView agent={selectedAgent} onBack={() => selectAgent(null)} />
      </div>
    )
  }

  return (
    <div className="w-full min-w-0">
      {isLoading && allAgents.length === 0 ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin w-5 h-5 border-2 border-[var(--color-brand)] border-t-transparent rounded-full" />
        </div>
      ) : error ? (
        <div className="text-center py-12 px-4">
          <span className="material-symbols-outlined text-[40px] text-[var(--color-error)] mb-3 block">error_outline</span>
          <p className="text-sm text-[var(--color-error)] mb-2">{error}</p>
          <button
            onClick={() => void fetchAgents(currentWorkDir)}
            className="text-xs text-[var(--color-text-accent)] hover:underline"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : allAgents.length === 0 ? (
        <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-container-low)]">
          <span className="material-symbols-outlined text-[40px] text-[var(--color-text-tertiary)] mb-3 block">smart_toy</span>
          <p className="text-sm text-[var(--color-text-secondary)] mb-1">{t('settings.agents.empty')}</p>
          <p className="text-xs text-[var(--color-text-tertiary)]">{t('settings.agents.emptyHint')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 min-w-0">
          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-container-low)] overflow-hidden">
            <div className="grid gap-4 px-5 py-5 min-w-0 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)] xl:items-end">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--color-text-tertiary)] mb-2">
                  {t('settings.agents.browserEyebrow')}
                </div>
                <div className="flex items-center gap-3 mb-2">
                  <span className="material-symbols-outlined text-[22px] text-[var(--color-brand)]">
                    smart_toy
                  </span>
                  <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
                    {t('settings.agents.browserTitle')}
                  </h3>
                </div>
                <p className="text-sm leading-6 text-[var(--color-text-secondary)] max-w-3xl">
                  {t('settings.agents.description')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 min-w-0 sm:grid-cols-3">
                <SummaryCard
                  label={t('settings.agents.summary.totalAgents')}
                  value={String(allAgents.length)}
                  icon="smart_toy"
                />
                <SummaryCard
                  label={t('settings.agents.summary.activeAgents')}
                  value={String(activeAgents.length)}
                  icon="bolt"
                />
                <SummaryCard
                  label={t('settings.agents.summary.sources')}
                  value={String(sourceCount)}
                  icon="layers"
                  className="col-span-2 sm:col-span-1"
                />
              </div>
            </div>
          </section>

          <div className={`grid gap-4 ${sourceCount >= 2 ? 'xl:grid-cols-2' : ''}`}>
            {AGENT_SOURCE_ORDER.map((source) => {
              const group = groupedAgents[source]
              if (!group?.length) return null

              const sourceLabel = t(`settings.agents.source.${source}`)
              return (
                <section
                  key={source}
                  className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden min-w-0"
                >
                  <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--color-border)] bg-[var(--color-surface-container-low)]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${getAgentSourceAccentClass(source)}`}>
                          <span className="material-symbols-outlined text-[16px]">
                            {getAgentSourceIcon(source)}
                          </span>
                        </span>
                        <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
                          {sourceLabel}
                        </h4>
                        <span className="text-xs text-[var(--color-text-tertiary)]">
                          {group.length}
                        </span>
                      </div>
                      <p className="text-xs leading-5 text-[var(--color-text-tertiary)]">
                        {t('settings.agents.groupHint', {
                          source: sourceLabel,
                          count: String(group.length),
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col p-2">
                    {group.map((agent) => (
                      <button
                        key={`${agent.source}-${agent.agentType}`}
                        onClick={() => selectAgent(agent)}
                        className="group rounded-xl border border-transparent px-3 py-3 text-left transition-all hover:border-[var(--color-border-focus)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]"
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className="mt-0.5 flex-shrink-0 inline-flex items-center justify-center"
                            style={{ color: getAgentDotColor(agent.color) }}
                          >
                            <span className="material-symbols-outlined text-[18px]">smart_toy</span>
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-[var(--color-text-primary)] break-all">
                                {agent.agentType}
                              </span>
                              {agent.modelDisplay && (
                                <MetaPill>{agent.modelDisplay}</MetaPill>
                              )}
                              <MetaPill>{sourceLabel}</MetaPill>
                              <MetaPill>
                                {agent.isActive
                                  ? t('settings.agents.status.active')
                                  : t('settings.agents.status.available')}
                              </MetaPill>
                              {agent.overriddenBy && (
                                <MetaPill>
                                  {t('settings.agents.overriddenBy', {
                                    source: t(`settings.agents.source.${agent.overriddenBy}`),
                                  })}
                                </MetaPill>
                              )}
                            </div>
                            <div className="mt-1 text-xs leading-5 text-[var(--color-text-secondary)] break-words [&_.prose]:text-xs [&_.prose]:leading-5 [&_.prose]:text-[var(--color-text-secondary)]">
                              <MarkdownRenderer
                                content={agent.description || t('settings.agents.noDescription')}
                              />
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--color-text-tertiary)]">
                              <span>
                                {agent.tools?.length
                                  ? t('settings.agents.toolCount', { count: String(agent.tools.length) })
                                  : t('settings.agents.noTools')}
                              </span>
                              {agent.baseDir && (
                                <span className="break-all">{agent.baseDir}</span>
                              )}
                            </div>
                          </div>
                          <span className="material-symbols-outlined text-[18px] text-[var(--color-text-tertiary)] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100">
                            chevron_right
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function AgentDetailView({ agent, onBack }: { agent: AgentDefinition; onBack: () => void }) {
  const t = useTranslation()
  const sourceLabel = t(`settings.agents.source.${agent.source}`)

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 min-w-0">
      <div>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          {t('settings.agents.backToList')}
        </button>
      </div>

      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-container-low)] overflow-hidden">
        <div className="grid gap-4 px-5 py-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.9fr)] lg:items-start">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--color-text-tertiary)] mb-2">
              {t('settings.agents.entryEyebrow')}
            </div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="h-3 w-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: getAgentDotColor(agent.color) }}
              />
              <h3 className="text-[22px] font-semibold leading-tight text-[var(--color-text-primary)] break-all">
                {agent.agentType}
              </h3>
              <MetaPill>{sourceLabel}</MetaPill>
              {agent.modelDisplay && <MetaPill>{agent.modelDisplay}</MetaPill>}
              <MetaPill>
                {agent.isActive
                  ? t('settings.agents.status.active')
                  : t('settings.agents.status.available')}
              </MetaPill>
              {agent.overriddenBy && (
                <MetaPill>
                  {t('settings.agents.overriddenByShort', {
                    source: t(`settings.agents.source.${agent.overriddenBy}`),
                  })}
                </MetaPill>
              )}
            </div>
            <div className="max-w-4xl text-sm leading-6 text-[var(--color-text-secondary)]">
              <MarkdownRenderer
                content={agent.description || t('settings.agents.noDescription')}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[var(--color-text-tertiary)]">
              <span>
                {agent.tools?.length
                  ? t('settings.agents.toolCount', { count: String(agent.tools.length) })
                  : t('settings.agents.noTools')}
              </span>
              {agent.baseDir && <span className="break-all">{agent.baseDir}</span>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            <DetailStat
              label={t('settings.agents.summary.source')}
              value={sourceLabel}
              icon="layers"
            />
            <DetailStat
              label={t('settings.agents.summary.model')}
              value={agent.modelDisplay || '—'}
              icon="psychology"
            />
            <DetailStat
              label={t('settings.agents.summary.tools')}
              value={String(agent.tools?.length ?? 0)}
              icon="build"
            />
            <DetailStat
              label={t('settings.agents.summary.status')}
              value={agent.isActive ? t('settings.agents.status.active') : t('settings.agents.status.available')}
              icon="bolt"
            />
          </div>
        </div>
      </section>

      {agent.tools && agent.tools.length > 0 && (
        <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-[18px] text-[var(--color-text-tertiary)]">
              build
            </span>
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
              {t('settings.agents.tools')}
            </h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {agent.tools.map((tool) => (
              <MetaPill key={tool}>{tool}</MetaPill>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-1 min-h-0 min-w-0 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-container-low)] px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono text-[var(--color-text-secondary)] break-all">
                  {agent.baseDir || sourceLabel}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[var(--color-text-tertiary)]">
                {t('settings.agents.promptHint')}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-tertiary)] border border-[var(--color-border)]">
                {t('settings.agents.systemPrompt')}
              </span>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-surface-container-lowest)]">
            {agent.systemPrompt ? (
              <div className="px-6 py-5 lg:px-8">
                <MarkdownRenderer
                  content={agent.systemPrompt}
                  variant="document"
                  className="mx-auto max-w-[72ch]"
                />
              </div>
            ) : (
              <div className="px-6 py-10 text-center">
                <span className="material-symbols-outlined text-[32px] text-[var(--color-text-tertiary)] mb-2 block">
                  article
                </span>
                <p className="text-sm text-[var(--color-text-tertiary)]">
                  {t('settings.agents.noSystemPrompt')}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

function getAgentDotColor(color?: string) {
  return color && AGENT_COLORS[color] ? AGENT_COLORS[color] : 'var(--color-text-tertiary)'
}

function getAgentSourceIcon(source: AgentSource) {
  switch (source) {
    case 'userSettings':
      return 'person'
    case 'projectSettings':
      return 'folder'
    case 'localSettings':
      return 'folder_lock'
    case 'policySettings':
      return 'shield'
    case 'plugin':
      return 'extension'
    case 'flagSettings':
      return 'terminal'
    case 'built-in':
      return 'inventory_2'
  }
}

function getAgentSourceAccentClass(source: AgentSource) {
  switch (source) {
    case 'userSettings':
      return 'bg-[var(--color-primary-fixed)] text-[var(--color-brand)]'
    case 'projectSettings':
      return 'bg-[var(--color-success-container)] text-[var(--color-success)]'
    case 'localSettings':
      return 'bg-[var(--color-info-container)] text-[var(--color-info)]'
    case 'policySettings':
      return 'bg-[var(--color-warning-container)] text-[var(--color-warning)]'
    case 'plugin':
      return 'bg-[var(--color-warning-container)] text-[var(--color-warning)]'
    case 'flagSettings':
      return 'bg-[var(--color-error)]/10 text-[var(--color-error)]'
    case 'built-in':
      return 'bg-[var(--color-surface-container-high)] text-[var(--color-text-tertiary)]'
  }
}

function MetaPill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]">
      {children}
    </span>
  )
}

function SummaryCard({
  label,
  value,
  icon,
  className = '',
}: {
  label: string
  value: string
  icon: string
  className?: string
}) {
  return (
    <div className={`rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 min-w-0 ${className}`}>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--color-text-tertiary)] min-w-0">
        <span className="material-symbols-outlined text-[14px] flex-shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2 text-lg font-semibold text-[var(--color-text-primary)] truncate">
        {value}
      </div>
    </div>
  )
}

function DetailStat({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: string
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[var(--color-text-tertiary)]">
        <span className="material-symbols-outlined text-[14px]">{icon}</span>
        <span>{label}</span>
      </div>
      <div className="mt-2 text-base font-semibold text-[var(--color-text-primary)] break-all">
        {value}
      </div>
    </div>
  )
}
// ─── Skill Settings ──────────────────────────────────────

function SkillSettings() {
  const selectedSkill = useSkillStore((s) => s.selectedSkill)
  const t = useTranslation()

  if (selectedSkill) {
    return (
      <div className="w-full min-w-0">
        <SkillDetail />
      </div>
    )
  }

  return (
    <div className="w-full min-w-0">
      <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-1">
        {t('settings.skills.title')}
      </h2>
      <p className="text-sm text-[var(--color-text-tertiary)] mb-4">
        {t('settings.skills.description')}
      </p>
      <SkillList />
    </div>
  )
}

// ─── About Settings ──────────────────────────────────────

const GITHUB_REPO = 'C:\\Users\\Administrator\\Desktop\\CLAW CODE\\cc-haha-upstream\\desktop'
const AUTHOR_GITHUB = 'C:\\Users\\Administrator\\Desktop\\CLAW CODE\\claw-desktop-adapter'
type SocialLink = { name: string; icon: string; url: string; label: string }
const SOCIAL_LINKS: SocialLink[] = []

function AboutSettings() {
  const t = useTranslation()
  const [version, setVersion] = useState('')

  useEffect(() => {
    import('@tauri-apps/api/app').then((mod) => mod.getVersion()).then(setVersion).catch(() => setVersion('0.1.0'))
  }, [])

  const openUrl = (url: string) => {
    import('@tauri-apps/plugin-shell').then((mod) => mod.open(url)).catch(() => window.open(url, '_blank'))
  }

  return (
    <div className="w-full min-w-0 max-w-lg mx-auto flex flex-col items-center py-6">
      {/* Logo + App Name + Version */}
      <img src="/app-icon.jpg" alt="CLAW CODE Desktop" className="w-20 h-20 rounded-2xl shadow-md mb-4" />
      <h1 className="text-xl font-bold text-[var(--color-text-primary)]">CLAW CODE Desktop</h1>
      {version && (
        <span className="text-xs text-[var(--color-text-tertiary)] mt-1">{t('settings.about.version')} {version}</span>
      )}

      {/* GitHub Repo */}
      <div className="mt-6 w-full">
        <button
          onClick={() => openUrl(GITHUB_REPO)}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer"
        >
          <img src="/icons/github.svg" alt="GitHub" className="w-5 h-5 opacity-70" />
          <div className="flex-1 text-left">
            <div className="text-sm font-medium text-[var(--color-text-primary)]">Desktop UI source</div>
            <div className="text-xs text-[var(--color-text-tertiary)]">本地桌面壳源码目录</div>
          </div>
          <span className="material-symbols-outlined text-[16px] text-[var(--color-text-tertiary)]">open_in_new</span>
        </button>
      </div>

      {/* Divider */}
      <div className="w-full border-t border-[var(--color-border)]/40 my-6" />

      {/* Author */}
      <div className="w-full">
        <h3 className="text-xs font-medium text-[var(--color-text-tertiary)] uppercase tracking-wider mb-3">{t('settings.about.author')}</h3>
        <button
          onClick={() => openUrl(AUTHOR_GITHUB)}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer"
        >
          <img src="/icons/github.svg" alt="GitHub" className="w-4 h-4 opacity-60" />
          <span className="text-sm text-[var(--color-text-primary)]">claw-desktop-adapter</span>
          <span className="text-xs text-[var(--color-text-tertiary)] ml-auto">Adapter</span>
        </button>
      </div>

      {/* Social Media */}
      <div className="hidden w-full mt-4">
        <h3 className="text-xs font-medium text-[var(--color-text-tertiary)] uppercase tracking-wider mb-3">{t('settings.about.socialMedia')}</h3>
        <div className="flex flex-col gap-0.5">
          {SOCIAL_LINKS.map((link) => (
            <button
              key={link.name}
              onClick={() => openUrl(link.url)}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer"
            >
              <img src={link.icon} alt={link.name} className="w-4 h-4 opacity-60" />
              <span className="text-sm text-[var(--color-text-primary)]">{link.label}</span>
              <span className="text-xs text-[var(--color-text-tertiary)] ml-auto">{link.name}</span>
            </button>
          ))}
          <button
            onClick={() => openUrl('mailto:relakkes@gmail.com')}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] opacity-60">mail</span>
            <span className="text-sm text-[var(--color-text-primary)]">relakkes@gmail.com</span>
            <span className="text-xs text-[var(--color-text-tertiary)] ml-auto">Email</span>
          </button>
        </div>
      </div>
    </div>
  )
}
