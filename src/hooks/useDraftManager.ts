import { useCallback, useState } from 'react'
import type { PricingSectionValue } from '../components/PricingSection'

const STORAGE_KEY = 'plan-drafts'
const MAX_DRAFTS = 10
const DRAFT_VERSION = 1
export const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

export interface DraftData {
  usageEnabled: boolean
  trialDays: string
  pricing: PricingSectionValue
}

export interface DraftEntry {
  id: string
  savedAt: string
  version: number
  data: DraftData
}

export function pruneExpired(drafts: DraftEntry[], now = Date.now()): DraftEntry[] {
  return drafts.filter((d) => now - new Date(d.savedAt).getTime() < DRAFT_TTL_MS)
}

function generateId(): string {
  return crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)
}

function loadDrafts(): DraftEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const live = pruneExpired(parsed as DraftEntry[])
    // Persist the pruned list so stale entries don't linger in storage
    if (live.length !== (parsed as DraftEntry[]).length) {
      persistDrafts(live)
    }
    return live
  } catch {
    return []
  }
}

function persistDrafts(drafts: DraftEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts))
  } catch {
    // Storage full – silently ignore
  }
}

export function useDraftManager() {
  const [drafts, setDrafts] = useState<DraftEntry[]>(() => loadDrafts())

  const pruneExpiredDrafts = useCallback(() => {
    setDrafts((prev) => {
      const next = pruneExpired(prev)
      if (next.length !== prev.length) {
        persistDrafts(next)
      }
      return next
    })
  }, [])

  const saveDraft = useCallback((data: DraftData): DraftEntry => {
    const entry: DraftEntry = {
      id: generateId(),
      savedAt: new Date().toISOString(),
      version: DRAFT_VERSION,
      data,
    }
    setDrafts((prev) => {
      const next = [entry, ...prev].slice(0, MAX_DRAFTS)
      persistDrafts(next)
      return next
    })
    return entry
  }, [])

  const upsertDraft = useCallback((id: string | undefined, data: DraftData): DraftEntry => {
    const existingId = id && loadDrafts().some((d) => d.id === id) ? id : undefined
    const entry: DraftEntry = {
      id: existingId ?? generateId(),
      savedAt: new Date().toISOString(),
      version: DRAFT_VERSION,
      data,
    }
    setDrafts((prev) => {
      const index = prev.findIndex((d) => d.id === entry.id)
      const next =
        index >= 0
          ? [entry, ...prev.filter((d) => d.id !== entry.id)]
          : [entry, ...prev]
      const capped = next.slice(0, MAX_DRAFTS)
      persistDrafts(capped)
      return capped
    })
    return entry
  }, [])

  const deleteDraft = useCallback((id: string) => {
    setDrafts((prev) => {
      const next = prev.filter((d) => d.id !== id)
      persistDrafts(next)
      return next
    })
  }, [])

  const getDraftById = useCallback(
    (id: string): DraftEntry | undefined => {
      return loadDrafts().find((d) => d.id === id)
    },
    [],
  )

  return {
    drafts,
    saveDraft,
    upsertDraft,
    deleteDraft,
    getDraftById,
    pruneExpired: pruneExpiredDrafts,
  }
}
