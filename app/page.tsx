'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, type Schedule, type ExecutionLog } from '@/lib/scheduler'
import { FiCopy, FiDownload, FiRefreshCw, FiPlay, FiPause, FiClock, FiCheck, FiAlertCircle, FiImage, FiFileText, FiHash, FiExternalLink, FiLoader, FiCalendar, FiActivity } from 'react-icons/fi'

// ---------------------------------------------------------------------------
// Agent IDs
// ---------------------------------------------------------------------------
const MANAGER_AGENT_ID = '699964b30fc64800c899bc50'
const IMAGE_AGENT_ID = '699964b3deebc613f158659d'
const SCHEDULE_ID = '69996cfe399dfadeac37e3bd'

const AGENTS = [
  { id: MANAGER_AGENT_ID, name: 'Content Workflow Manager', role: 'Orchestrates the full content pipeline' },
  { id: '69996499730bbd74d53e8b5f', name: 'Tech News Research Agent', role: 'Discovers trending tech news' },
  { id: '69996499e3502b03b1c6dfad', name: 'News Summarizer Agent', role: 'Summarizes news stories' },
  { id: '6999649abbc45d3372ca0b2c', name: 'LinkedIn Post Writer Agent', role: 'Writes LinkedIn posts' },
  { id: IMAGE_AGENT_ID, name: 'Poster Image Generator Agent', role: 'Generates poster images via DALL-E 3' },
]

// ---------------------------------------------------------------------------
// TypeScript interfaces
// ---------------------------------------------------------------------------
interface ManagerResponse {
  tech_news: string
  news_summary: string
  linkedin_post: string
  poster_headline: string
  poster_tagline: string
  ai_image_prompt: string
  hashtags: string
  source_url: string
}

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------
const SAMPLE_DATA: ManagerResponse = {
  tech_news: 'OpenAI Launches GPT-5 with Reasoning Capabilities - OpenAI has released GPT-5, featuring advanced reasoning and multimodal capabilities that set a new benchmark in AI performance.',
  news_summary: 'OpenAI released GPT-5 yesterday, marking a significant leap in AI capabilities. The model features advanced reasoning, improved multimodal understanding, and faster response times. Industry analysts predict this will accelerate AI adoption across enterprises. Early benchmarks show a 40% improvement over GPT-4 on complex reasoning tasks.',
  linkedin_post: 'The future of AI just took a massive leap forward.\n\nYesterday, OpenAI unveiled GPT-5 -- and it is not just an incremental upgrade. This is a paradigm shift in what AI can do.\n\nKey takeaways:\n- Advanced reasoning capabilities that rival human experts\n- 3x faster than previous models\n- Enterprise-ready from day one\n- New multimodal features for vision and audio\n\nThe implications for every industry are staggering. From healthcare diagnostics to financial modeling, GPT-5 opens doors we did not even know existed.\n\nHow will this change your workflow?\n\n#AI #GPT5 #OpenAI #TechNews #Innovation #FutureOfWork #ArtificialIntelligence',
  poster_headline: 'GPT-5 Changes Everything We Know',
  poster_tagline: 'The next generation of AI is here',
  ai_image_prompt: 'A 1:1 square poster with futuristic neural network visualization, deep blue and teal palette, electric accents, clean geometric design, abstract data flow elements, no text',
  hashtags: '#AI #GPT5 #OpenAI #TechNews #Innovation #FutureOfWork #ArtificialIntelligence',
  source_url: 'https://techcrunch.com/2026/02/21/openai-gpt5-launch',
}

const SAMPLE_IMAGE_URL = 'https://placehold.co/1024x1024/0a1628/38bdf8?text=GPT-5+Poster'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function parseManagerResponse(result: Record<string, unknown> | string | undefined | null): ManagerResponse | null {
  if (!result) return null
  let parsed: Record<string, unknown> = {}
  if (typeof result === 'string') {
    try { parsed = JSON.parse(result) } catch { return null }
  } else {
    parsed = result as Record<string, unknown>
  }
  return {
    tech_news: typeof parsed?.tech_news === 'string' ? parsed.tech_news : '',
    news_summary: typeof parsed?.news_summary === 'string' ? parsed.news_summary : '',
    linkedin_post: typeof parsed?.linkedin_post === 'string' ? parsed.linkedin_post : '',
    poster_headline: typeof parsed?.poster_headline === 'string' ? parsed.poster_headline : '',
    poster_tagline: typeof parsed?.poster_tagline === 'string' ? parsed.poster_tagline : '',
    ai_image_prompt: typeof parsed?.ai_image_prompt === 'string' ? parsed.ai_image_prompt : '',
    hashtags: typeof parsed?.hashtags === 'string' ? parsed.hashtags : '',
    source_url: typeof parsed?.source_url === 'string' ? parsed.source_url : '',
  }
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '--'
  try {
    const d = new Date(dateStr)
    return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return dateStr
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------
function SkeletonBlock() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-4 bg-[hsl(0,0%,15%)] w-3/4" />
      <div className="h-4 bg-[hsl(0,0%,15%)] w-full" />
      <div className="h-4 bg-[hsl(0,0%,15%)] w-5/6" />
      <div className="h-4 bg-[hsl(0,0%,15%)] w-2/3" />
    </div>
  )
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard not available */ }
  }
  return (
    <button onClick={handleCopy} className="flex items-center gap-1.5 px-2 py-1 text-xs text-[hsl(0,0%,55%)] hover:text-[hsl(0,0%,92%)] transition-colors flex-shrink-0" title={label ?? 'Copy'}>
      {copied ? <FiCheck className="w-3.5 h-3.5 text-green-400" /> : <FiCopy className="w-3.5 h-3.5" />}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  )
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${active ? 'bg-green-500' : 'bg-yellow-500'}`} />
  )
}

function SectionHeader({ icon, title, actions }: { icon: React.ReactNode; title: string; actions?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <span className="text-[hsl(0,70%,55%)]">{icon}</span>
        <h2 className="text-xs font-mono uppercase tracking-widest text-[hsl(0,0%,55%)]">{title}</h2>
      </div>
      {actions && <div className="flex items-center gap-1">{actions}</div>}
    </div>
  )
}

function LinkedInPostRenderer({ post }: { post: string }) {
  if (!post) return null
  const lines = post.split('\n')
  return (
    <div className="space-y-2">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (!trimmed) return <div key={i} className="h-2" />
        if (i === 0) return <p key={i} className="text-base font-bold leading-relaxed text-[hsl(0,0%,92%)]">{trimmed}</p>
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return <li key={i} className="ml-5 list-disc text-sm leading-relaxed text-[hsl(0,0%,80%)]">{formatInline(trimmed.slice(2))}</li>
        }
        if (/^#\w/.test(trimmed)) {
          const tags = trimmed.split(/\s+/)
          return (
            <div key={i} className="flex flex-wrap gap-2 mt-2">
              {tags.map((tag, j) => (
                <span key={j} className="text-[hsl(0,70%,55%)] text-sm font-medium">{tag}</span>
              ))}
            </div>
          )
        }
        return <p key={i} className="text-sm leading-relaxed text-[hsl(0,0%,80%)]">{formatInline(trimmed)}</p>
      })}
    </div>
  )
}

function HashtagDisplay({ hashtags }: { hashtags: string }) {
  if (!hashtags) return null
  const tags = hashtags.split(/\s+/).filter((t: string) => t.startsWith('#'))
  if (tags.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-[hsl(0,0%,15%)]">
      {tags.map((tag: string, i: number) => (
        <span key={i} className="px-2.5 py-1 text-xs font-mono bg-[hsl(0,0%,12%)] text-[hsl(0,70%,55%)] border border-[hsl(0,0%,18%)]">{tag}</span>
      ))}
    </div>
  )
}

function ScheduleSection({
  schedule,
  logs,
  scheduleLoading,
  onPauseResume,
  onRefreshLogs,
}: {
  schedule: Schedule | null
  logs: ExecutionLog[]
  scheduleLoading: boolean
  onPauseResume: () => void
  onRefreshLogs: () => void
}) {
  const isActive = schedule?.is_active ?? false
  return (
    <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
      <SectionHeader icon={<FiCalendar className="w-4 h-4" />} title="Schedule Management" />
      {!schedule ? (
        <div className="text-sm text-[hsl(0,0%,55%)]">{scheduleLoading ? 'Loading schedule...' : 'No schedule found'}</div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-1">Frequency</div>
              <div className="text-sm text-[hsl(0,0%,92%)] font-medium">{schedule?.cron_expression ? cronToHuman(schedule.cron_expression) : '--'}</div>
              <div className="text-xs text-[hsl(0,0%,40%)] mt-0.5">{schedule?.timezone ?? ''}</div>
            </div>
            <div>
              <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-1">Next Run</div>
              <div className="text-sm text-[hsl(0,0%,92%)]">{formatDate(schedule?.next_run_time)}</div>
            </div>
            <div>
              <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-1">Last Run</div>
              <div className="text-sm text-[hsl(0,0%,92%)]">{formatDate(schedule?.last_run_at)}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2 border-t border-[hsl(0,0%,15%)]">
            <div className="flex items-center gap-2">
              <StatusDot active={isActive} />
              <span className="text-xs font-mono uppercase tracking-wider text-[hsl(0,0%,55%)]">{isActive ? 'Active' : 'Paused'}</span>
            </div>
            <button onClick={onPauseResume} disabled={scheduleLoading} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-[hsl(0,0%,18%)] text-[hsl(0,0%,92%)] hover:bg-[hsl(0,0%,12%)] transition-colors disabled:opacity-50">
              {scheduleLoading ? <FiLoader className="w-3 h-3 animate-spin" /> : isActive ? <FiPause className="w-3 h-3" /> : <FiPlay className="w-3 h-3" />}
              {isActive ? 'Pause' : 'Resume'}
            </button>
          </div>
          {Array.isArray(logs) && logs.length > 0 && (
            <div className="pt-2 border-t border-[hsl(0,0%,15%)]">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider">Recent Executions</div>
                <button onClick={onRefreshLogs} className="text-[hsl(0,0%,55%)] hover:text-[hsl(0,0%,92%)] transition-colors" title="Refresh logs">
                  <FiRefreshCw className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-1">
                {logs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex items-center justify-between text-xs py-1.5 border-b border-[hsl(0,0%,12%)] last:border-0">
                    <div className="flex items-center gap-2">
                      {log.success ? <FiCheck className="w-3 h-3 text-green-400" /> : <FiAlertCircle className="w-3 h-3 text-[hsl(0,70%,55%)]" />}
                      <span className="text-[hsl(0,0%,70%)]">{formatDate(log.executed_at)}</span>
                    </div>
                    <span className={`font-mono ${log.success ? 'text-green-400' : 'text-[hsl(0,70%,55%)]'}`}>{log.success ? 'SUCCESS' : 'FAILED'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
      <SectionHeader icon={<FiActivity className="w-4 h-4" />} title="Agent Pipeline" />
      <div className="space-y-2">
        {AGENTS.map((agent) => (
          <div key={agent.id} className="flex items-center gap-3 py-2">
            <span className={`inline-block w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-[hsl(0,70%,55%)] animate-pulse' : 'bg-[hsl(0,0%,30%)]'}`} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-[hsl(0,0%,85%)] truncate">{agent.name}</div>
              <div className="text-xs text-[hsl(0,0%,45%)] truncate">{agent.role}</div>
            </div>
            {activeAgentId === agent.id && (
              <span className="text-xs font-mono text-[hsl(0,70%,55%)] uppercase tracking-wider flex-shrink-0">Active</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[hsl(0,0%,6%)] text-[hsl(0,0%,92%)]">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-[hsl(0,0%,55%)] mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-[hsl(0,0%,92%)] text-[hsl(0,0%,6%)] text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function Page() {
  // Content state
  const [contentData, setContentData] = useState<ManagerResponse | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [contentLoading, setContentLoading] = useState(false)
  const [imageLoading, setImageLoading] = useState(false)
  const [contentError, setContentError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleMode, setSampleMode] = useState(false)
  const [copyAllDone, setCopyAllDone] = useState(false)

  // Schedule state
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [logs, setLogs] = useState<ExecutionLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)

  // Today's date (client-side only)
  const [todayStr, setTodayStr] = useState('')
  useEffect(() => {
    setTodayStr(
      new Date().toLocaleDateString('en-IN', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    )
  }, [])

  // Fetch schedule on mount
  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const res = await listSchedules()
      if (res.success && Array.isArray(res.schedules)) {
        const found = res.schedules.find((s) => s.id === SCHEDULE_ID)
        if (found) {
          setSchedule(found)
        } else if (res.schedules.length > 0) {
          setSchedule(res.schedules[0])
        }
      }
    } catch { /* ignore */ }
    setScheduleLoading(false)
  }, [])

  const loadLogs = useCallback(async () => {
    const sid = schedule?.id ?? SCHEDULE_ID
    if (!sid) return
    try {
      const res = await getScheduleLogs(sid, { limit: 5 })
      if (res.success && Array.isArray(res.executions)) {
        setLogs(res.executions)
      }
    } catch { /* ignore */ }
  }, [schedule?.id])

  useEffect(() => { loadSchedules() }, [loadSchedules])
  useEffect(() => { loadLogs() }, [loadLogs])

  // Pause / Resume handler
  const handlePauseResume = async () => {
    if (!schedule) return
    setScheduleLoading(true)
    if (schedule.is_active) {
      await pauseSchedule(schedule.id)
    } else {
      await resumeSchedule(schedule.id)
    }
    await loadSchedules()
    setScheduleLoading(false)
  }

  // Effective display data (sample or real)
  const displayData = sampleMode && !contentData ? SAMPLE_DATA : contentData
  const displayImage = sampleMode && !imageUrl ? SAMPLE_IMAGE_URL : imageUrl

  // Run content generation via manager agent
  const handleRunNow = async () => {
    setContentLoading(true)
    setContentError(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    try {
      const result = await callAIAgent(
        "Generate today's trending tech news LinkedIn post with poster headline, tagline, and AI image prompt",
        MANAGER_AGENT_ID
      )
      if (result.success) {
        const parsed = parseManagerResponse(result?.response?.result)
        if (parsed && (parsed.tech_news || parsed.linkedin_post)) {
          setContentData(parsed)
        } else {
          setContentError('Could not parse agent response. The response may be empty or in an unexpected format.')
        }
      } else {
        setContentError(result?.error ?? result?.response?.message ?? 'Content generation failed. Please try again.')
      }
    } catch (err) {
      setContentError(err instanceof Error ? err.message : 'Unexpected error during content generation.')
    }
    setActiveAgentId(null)
    setContentLoading(false)
  }

  // Generate poster image
  const handleGenerateImage = async () => {
    const prompt = displayData?.ai_image_prompt
    if (!prompt) return
    setImageLoading(true)
    setImageError(null)
    setActiveAgentId(IMAGE_AGENT_ID)
    try {
      const result = await callAIAgent(prompt, IMAGE_AGENT_ID)
      if (result.success) {
        const files = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs.artifact_files : []
        const url = (files.length > 0 && files[0]?.file_url) ? files[0].file_url : null
        if (url) {
          setImageUrl(url)
        } else {
          setImageError('Image was generated but no file URL was returned.')
        }
      } else {
        setImageError(result?.error ?? result?.response?.message ?? 'Image generation failed. Please try again.')
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Unexpected error during image generation.')
    }
    setActiveAgentId(null)
    setImageLoading(false)
  }

  // Download image
  const handleDownloadImage = async () => {
    const url = displayImage
    if (!url) return
    try {
      const res = await fetch(url)
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = 'linkedin-poster.png'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(blobUrl)
    } catch { /* download failed silently */ }
  }

  // Copy all content
  const handleCopyAll = async () => {
    const d = displayData
    if (!d) return
    const text = [
      'TECH NEWS',
      d.tech_news ?? '',
      '',
      `Source: ${d.source_url ?? ''}`,
      '',
      '---',
      '',
      'LINKEDIN POST',
      d.linkedin_post ?? '',
      '',
      '---',
      '',
      'POSTER HEADLINE',
      d.poster_headline ?? '',
      '',
      'POSTER TAGLINE',
      d.poster_tagline ?? '',
      '',
      'AI IMAGE PROMPT',
      d.ai_image_prompt ?? '',
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopyAllDone(true)
      setTimeout(() => setCopyAllDone(false), 2000)
    } catch { /* clipboard not available */ }
  }

  // Header status
  const headerStatus = contentLoading || imageLoading ? 'Running' : displayData ? 'Complete' : 'Idle'

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[hsl(0,0%,6%)] text-[hsl(0,0%,92%)] font-sans tracking-tight">
        {/* ============================================================== */}
        {/* HEADER                                                          */}
        {/* ============================================================== */}
        <header className="border-b border-[hsl(0,0%,18%)] px-4 sm:px-6 py-5">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-serif font-bold tracking-tight leading-tight">Daily Tech LinkedIn Visual Agent</h1>
              <p className="text-xs text-[hsl(0,0%,55%)] font-mono uppercase tracking-widest mt-1">{todayStr || 'Loading...'}</p>
            </div>
            <div className="flex items-center gap-4 flex-wrap">
              {/* Sample Data Toggle */}
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <span className="text-xs text-[hsl(0,0%,55%)] font-mono uppercase tracking-wider">Sample Data</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sampleMode}
                  onClick={() => setSampleMode(!sampleMode)}
                  className={`relative inline-flex h-5 w-9 items-center transition-colors ${sampleMode ? 'bg-[hsl(0,70%,55%)]' : 'bg-[hsl(0,0%,22%)]'}`}
                >
                  <span className={`inline-block h-3.5 w-3.5 bg-[hsl(0,0%,92%)] transition-transform duration-200 ${sampleMode ? 'translate-x-[18px]' : 'translate-x-[2px]'}`} />
                </button>
              </label>
              {/* Status Badge */}
              <div className={`flex items-center gap-2 px-3 py-1.5 border border-[hsl(0,0%,18%)] text-xs font-mono uppercase tracking-wider ${headerStatus === 'Running' ? 'text-yellow-400' : headerStatus === 'Complete' ? 'text-green-400' : 'text-[hsl(0,0%,55%)]'}`}>
                {headerStatus === 'Running' && <FiLoader className="w-3 h-3 animate-spin" />}
                {headerStatus === 'Complete' && <FiCheck className="w-3 h-3" />}
                {headerStatus === 'Idle' && <FiClock className="w-3 h-3" />}
                {headerStatus}
              </div>
            </div>
          </div>
        </header>

        {/* ============================================================== */}
        {/* MAIN                                                            */}
        {/* ============================================================== */}
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-28">
          {/* -------------------------------------------------------------- */}
          {/* Schedule Bar + Run Now                                         */}
          {/* -------------------------------------------------------------- */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8 border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-4">
            <div className="flex items-center gap-5 flex-wrap">
              <div className="flex items-center gap-2">
                <FiClock className="w-4 h-4 text-[hsl(0,0%,45%)]" />
                <span className="text-xs text-[hsl(0,0%,55%)] font-mono uppercase tracking-wider">Schedule:</span>
                <span className="text-sm text-[hsl(0,0%,92%)]">{schedule?.cron_expression ? cronToHuman(schedule.cron_expression) : 'Daily at 15:00'} IST</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusDot active={schedule?.is_active !== false} />
                <span className="text-xs font-mono uppercase tracking-wider text-[hsl(0,0%,55%)]">{schedule?.is_active !== false ? 'Active' : 'Paused'}</span>
              </div>
              {schedule?.next_run_time && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[hsl(0,0%,45%)] font-mono uppercase tracking-wider">Next:</span>
                  <span className="text-xs text-[hsl(0,0%,70%)]">{formatDate(schedule.next_run_time)}</span>
                </div>
              )}
            </div>
            <button
              onClick={handleRunNow}
              disabled={contentLoading}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[hsl(0,0%,92%)] text-[hsl(0,0%,6%)] text-sm font-semibold hover:bg-[hsl(0,0%,80%)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
            >
              {contentLoading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiPlay className="w-4 h-4" />}
              {contentLoading ? 'Generating...' : 'Run Now'}
            </button>
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Error display                                                  */}
          {/* -------------------------------------------------------------- */}
          {contentError && (
            <div className="flex items-start gap-3 p-4 mb-6 border border-[hsl(0,70%,55%)] bg-[hsl(0,70%,10%,0.3)]">
              <FiAlertCircle className="w-4 h-4 text-[hsl(0,70%,55%)] flex-shrink-0 mt-0.5" />
              <span className="text-sm text-[hsl(0,70%,65%)] flex-1">{contentError}</span>
              <button onClick={handleRunNow} className="text-xs text-[hsl(0,0%,92%)] border border-[hsl(0,0%,18%)] px-3 py-1 hover:bg-[hsl(0,0%,12%)] transition-colors flex-shrink-0">Retry</button>
            </div>
          )}

          {/* -------------------------------------------------------------- */}
          {/* Empty state                                                    */}
          {/* -------------------------------------------------------------- */}
          {!displayData && !contentLoading && !contentError && (
            <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-12 text-center mb-8">
              <FiFileText className="w-10 h-10 text-[hsl(0,0%,22%)] mx-auto mb-4" />
              <p className="text-lg font-serif text-[hsl(0,0%,70%)] mb-2">Your first daily post will be generated at 3:00 PM IST.</p>
              <p className="text-sm text-[hsl(0,0%,45%)] mb-1">Click "Run Now" above to generate immediately, or toggle "Sample Data" to preview the layout.</p>
            </div>
          )}

          {/* -------------------------------------------------------------- */}
          {/* Content loading skeletons                                      */}
          {/* -------------------------------------------------------------- */}
          {contentLoading && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <div className="text-xs font-mono uppercase tracking-widest text-[hsl(0,0%,30%)] mb-4">Tech News</div>
                <SkeletonBlock />
              </div>
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <div className="text-xs font-mono uppercase tracking-widest text-[hsl(0,0%,30%)] mb-4">LinkedIn Post</div>
                <SkeletonBlock />
              </div>
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <div className="text-xs font-mono uppercase tracking-widest text-[hsl(0,0%,30%)] mb-4">Poster Details</div>
                <SkeletonBlock />
              </div>
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <div className="text-xs font-mono uppercase tracking-widest text-[hsl(0,0%,30%)] mb-4">Poster Image</div>
                <div className="animate-pulse aspect-square bg-[hsl(0,0%,12%)]" />
              </div>
            </div>
          )}

          {/* -------------------------------------------------------------- */}
          {/* Content cards (visible when we have data)                      */}
          {/* -------------------------------------------------------------- */}
          {displayData && !contentLoading && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {/* ---- Tech News Card ---- */}
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <SectionHeader
                  icon={<FiFileText className="w-4 h-4" />}
                  title="Tech News"
                  actions={<CopyButton text={displayData.tech_news ?? ''} />}
                />
                <div className="text-sm leading-relaxed text-[hsl(0,0%,80%)]">
                  {renderMarkdown(displayData.tech_news ?? '')}
                </div>
                {(displayData.news_summary ?? '') !== '' && (
                  <div className="mt-5 pt-4 border-t border-[hsl(0,0%,15%)]">
                    <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-2">Summary</div>
                    <div className="text-sm leading-relaxed text-[hsl(0,0%,65%)]">
                      {renderMarkdown(displayData.news_summary)}
                    </div>
                  </div>
                )}
                {(displayData.source_url ?? '') !== '' && (
                  <div className="mt-4 pt-3 border-t border-[hsl(0,0%,15%)]">
                    <a
                      href={displayData.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[hsl(0,70%,55%)] hover:underline"
                    >
                      <FiExternalLink className="w-3 h-3" />
                      Source
                    </a>
                  </div>
                )}
              </div>

              {/* ---- LinkedIn Post Card ---- */}
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <SectionHeader
                  icon={<FiHash className="w-4 h-4" />}
                  title="LinkedIn Post"
                  actions={
                    <div className="flex items-center gap-1">
                      <CopyButton text={displayData.linkedin_post ?? ''} />
                      <button
                        onClick={handleRunNow}
                        disabled={contentLoading}
                        className="flex items-center p-1.5 text-[hsl(0,0%,55%)] hover:text-[hsl(0,0%,92%)] transition-colors disabled:opacity-50"
                        title="Regenerate content"
                      >
                        <FiRefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  }
                />
                <div className="max-h-[400px] overflow-y-auto pr-2">
                  <LinkedInPostRenderer post={displayData.linkedin_post ?? ''} />
                </div>
                <HashtagDisplay hashtags={displayData.hashtags ?? ''} />
              </div>

              {/* ---- Poster Details Card ---- */}
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <SectionHeader icon={<FiImage className="w-4 h-4" />} title="Poster Details" />
                <div className="space-y-5">
                  <div>
                    <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-2">Headline</div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xl font-serif font-bold leading-snug text-[hsl(0,0%,92%)]">{displayData.poster_headline ?? ''}</p>
                      <CopyButton text={displayData.poster_headline ?? ''} />
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-2">Tagline</div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm italic text-[hsl(0,0%,65%)] leading-relaxed">{displayData.poster_tagline ?? ''}</p>
                      <CopyButton text={displayData.poster_tagline ?? ''} />
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[hsl(0,0%,15%)]">
                    <div className="text-xs text-[hsl(0,0%,45%)] uppercase tracking-wider mb-2">AI Image Prompt</div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-[hsl(0,0%,55%)] leading-relaxed font-mono">{displayData.ai_image_prompt ?? ''}</p>
                      <CopyButton text={displayData.ai_image_prompt ?? ''} />
                    </div>
                  </div>
                </div>
              </div>

              {/* ---- Image Generation Panel ---- */}
              <div className="border border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] p-6">
                <SectionHeader icon={<FiImage className="w-4 h-4" />} title="Poster Image" />
                {imageError && (
                  <div className="flex items-start gap-2 p-3 mb-4 border border-[hsl(0,70%,55%)] bg-[hsl(0,70%,10%,0.3)]">
                    <FiAlertCircle className="w-3.5 h-3.5 text-[hsl(0,70%,55%)] flex-shrink-0 mt-0.5" />
                    <span className="text-xs text-[hsl(0,70%,65%)] flex-1">{imageError}</span>
                    <button onClick={handleGenerateImage} className="text-xs text-[hsl(0,0%,92%)] border border-[hsl(0,0%,18%)] px-2 py-0.5 hover:bg-[hsl(0,0%,12%)] flex-shrink-0">Retry</button>
                  </div>
                )}
                {imageLoading ? (
                  <div className="aspect-square bg-[hsl(0,0%,10%)] flex items-center justify-center">
                    <div className="text-center">
                      <FiLoader className="w-8 h-8 text-[hsl(0,0%,30%)] animate-spin mx-auto mb-3" />
                      <p className="text-xs text-[hsl(0,0%,45%)] font-mono uppercase tracking-wider">Generating image...</p>
                    </div>
                  </div>
                ) : displayImage ? (
                  <div>
                    <div className="aspect-square bg-[hsl(0,0%,10%)] overflow-hidden mb-4">
                      <img
                        src={displayImage}
                        alt="Generated LinkedIn poster"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleDownloadImage}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-[hsl(0,0%,18%)] text-[hsl(0,0%,92%)] hover:bg-[hsl(0,0%,12%)] transition-colors"
                      >
                        <FiDownload className="w-3 h-3" />
                        Download
                      </button>
                      <button
                        onClick={handleGenerateImage}
                        disabled={imageLoading || !(displayData?.ai_image_prompt)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-[hsl(0,0%,18%)] text-[hsl(0,0%,55%)] hover:text-[hsl(0,0%,92%)] hover:bg-[hsl(0,0%,12%)] transition-colors disabled:opacity-50"
                      >
                        <FiRefreshCw className="w-3 h-3" />
                        Regenerate
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-square bg-[hsl(0,0%,10%)] flex items-center justify-center">
                    <div className="text-center px-6">
                      <FiImage className="w-12 h-12 text-[hsl(0,0%,18%)] mx-auto mb-4" />
                      <p className="text-sm text-[hsl(0,0%,40%)] mb-5">Poster image will appear here after generation.</p>
                      <button
                        onClick={handleGenerateImage}
                        disabled={!(displayData?.ai_image_prompt) || imageLoading}
                        className="px-5 py-2.5 bg-[hsl(0,0%,92%)] text-[hsl(0,0%,6%)] text-sm font-semibold hover:bg-[hsl(0,0%,80%)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Generate Poster Image
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* -------------------------------------------------------------- */}
          {/* Schedule + Agents row                                          */}
          {/* -------------------------------------------------------------- */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ScheduleSection
              schedule={schedule}
              logs={logs}
              scheduleLoading={scheduleLoading}
              onPauseResume={handlePauseResume}
              onRefreshLogs={loadLogs}
            />
            <AgentInfoPanel activeAgentId={activeAgentId} />
          </div>
        </main>

        {/* ============================================================== */}
        {/* FLOATING ACTION BAR                                             */}
        {/* ============================================================== */}
        {displayData && (
          <div className="fixed bottom-0 left-0 right-0 border-t border-[hsl(0,0%,18%)] bg-[hsl(0,0%,8%)] z-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={handleGenerateImage}
                  disabled={imageLoading || !(displayData?.ai_image_prompt)}
                  className="flex items-center gap-2 px-4 py-2 bg-[hsl(0,0%,92%)] text-[hsl(0,0%,6%)] text-sm font-semibold hover:bg-[hsl(0,0%,80%)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {imageLoading ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiImage className="w-3.5 h-3.5" />}
                  {imageLoading ? 'Generating...' : 'Generate Poster Image'}
                </button>
                <button
                  onClick={handleCopyAll}
                  className="flex items-center gap-2 px-4 py-2 border border-[hsl(0,0%,18%)] text-sm text-[hsl(0,0%,92%)] hover:bg-[hsl(0,0%,12%)] transition-colors"
                >
                  {copyAllDone ? <FiCheck className="w-3.5 h-3.5 text-green-400" /> : <FiCopy className="w-3.5 h-3.5" />}
                  {copyAllDone ? 'Copied' : 'Copy All'}
                </button>
              </div>
              {displayImage && (
                <button
                  onClick={handleDownloadImage}
                  className="flex items-center gap-2 px-4 py-2 border border-[hsl(0,0%,18%)] text-sm text-[hsl(0,0%,92%)] hover:bg-[hsl(0,0%,12%)] transition-colors"
                >
                  <FiDownload className="w-3.5 h-3.5" />
                  Download Image
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  )
}
