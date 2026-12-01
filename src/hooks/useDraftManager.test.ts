/**
 * useDraftManager.test.ts
 *
 * Tests for draft persistence, MAX_DRAFTS cap, TTL pruning, and pruneExpired().
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useDraftManager, pruneExpired, DRAFT_TTL_MS, type DraftEntry, type DraftData } from './useDraftManager'

const STORAGE_KEY = 'plan-drafts'

const baseData: DraftData = {
  usageEnabled: false,
  trialDays: '',
  pricing: { price: '10', interval: 'month', priceType: 'currency' },
}

function makeEntry(savedAt: string, id = crypto.randomUUID()): DraftEntry {
  return { id, savedAt, version: 1, data: baseData }
}

function writeDrafts(entries: DraftEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

beforeEach(() => {
  localStorage.clear()
  vi.useRealTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

// ── pruneExpired (pure function) ────────────────────────────────────────────

describe('pruneExpired', () => {
  it('returns all drafts when none are expired', () => {
    const now = Date.now()
    const fresh = [
      makeEntry(new Date(now - 1_000).toISOString()),
      makeEntry(new Date(now - DRAFT_TTL_MS + 1_000).toISOString()),
    ]
    expect(pruneExpired(fresh, now)).toHaveLength(2)
  })

  it('removes drafts exactly at or beyond TTL', () => {
    const now = Date.now()
    const atLimit = makeEntry(new Date(now - DRAFT_TTL_MS).toISOString())
    const beyondLimit = makeEntry(new Date(now - DRAFT_TTL_MS - 1_000).toISOString())
    const fresh = makeEntry(new Date(now - 1_000).toISOString())
    const result = pruneExpired([atLimit, beyondLimit, fresh], now)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(fresh.id)
  })

  it('returns empty array when all drafts are expired', () => {
    const now = Date.now()
    const stale = [
      makeEntry(new Date(now - DRAFT_TTL_MS - 1).toISOString()),
      makeEntry(new Date(now - DRAFT_TTL_MS * 2).toISOString()),
    ]
    expect(pruneExpired(stale, now)).toHaveLength(0)
  })

  it('handles an empty input array', () => {
    expect(pruneExpired([], Date.now())).toHaveLength(0)
  })

  it('keeps a mix: only the fresh ones survive', () => {
    const now = Date.now()
    const entries = [
      makeEntry(new Date(now - 1_000).toISOString()),           // fresh
      makeEntry(new Date(now - DRAFT_TTL_MS * 2).toISOString()), // expired
      makeEntry(new Date(now - 60_000).toISOString()),           // fresh
    ]
    const result = pruneExpired(entries, now)
    expect(result).toHaveLength(2)
    expect(result.map((e) => e.id)).not.toContain(entries[1].id)
  })
})

// ── useDraftManager — load with pruning ────────────────────────────────────

describe('useDraftManager — TTL pruning on load', () => {
  it('filters expired drafts from localStorage on initialisation', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    const stale = makeEntry(new Date(now - DRAFT_TTL_MS - 1_000).toISOString())
    const fresh = makeEntry(new Date(now - 1_000).toISOString())
    writeDrafts([stale, fresh])

    const { result } = renderHook(() => useDraftManager())
    expect(result.current.drafts).toHaveLength(1)
    expect(result.current.drafts[0].id).toBe(fresh.id)
  })

  it('returns no drafts when every stored draft is expired', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    writeDrafts([
      makeEntry(new Date(now - DRAFT_TTL_MS * 2).toISOString()),
      makeEntry(new Date(now - DRAFT_TTL_MS - 1).toISOString()),
    ])

    const { result } = renderHook(() => useDraftManager())
    expect(result.current.drafts).toHaveLength(0)
  })

  it('returns all drafts when none are expired', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    writeDrafts([
      makeEntry(new Date(now - 1_000).toISOString()),
      makeEntry(new Date(now - 60_000).toISOString()),
    ])

    const { result } = renderHook(() => useDraftManager())
    expect(result.current.drafts).toHaveLength(2)
  })

  it('writes the pruned list back to localStorage when stale entries are removed', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    const stale = makeEntry(new Date(now - DRAFT_TTL_MS - 1_000).toISOString())
    const fresh = makeEntry(new Date(now - 500).toISOString())
    writeDrafts([stale, fresh])

    renderHook(() => useDraftManager())

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as DraftEntry[]
    expect(stored).toHaveLength(1)
    expect(stored[0].id).toBe(fresh.id)
  })
})

// ── useDraftManager — pruneExpired() callable ──────────────────────────────

describe('useDraftManager — pruneExpired() hook method', () => {
  it('removes expired drafts from state when called', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    const fresh = makeEntry(new Date(now - 1_000).toISOString())
    writeDrafts([fresh])

    const { result } = renderHook(() => useDraftManager())
    expect(result.current.drafts).toHaveLength(1)

    // Advance time past the TTL
    vi.setSystemTime(now + DRAFT_TTL_MS + 1_000)

    act(() => {
      result.current.pruneExpired()
    })

    expect(result.current.drafts).toHaveLength(0)
  })

  it('leaves fresh drafts untouched when called', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    writeDrafts([makeEntry(new Date(now - 1_000).toISOString())])
    const { result } = renderHook(() => useDraftManager())

    act(() => {
      result.current.pruneExpired()
    })

    expect(result.current.drafts).toHaveLength(1)
  })
})

// ── useDraftManager — MAX_DRAFTS cap ──────────────────────────────────────

describe('useDraftManager — MAX_DRAFTS cap', () => {
  it('never holds more than 10 drafts after repeated saves', () => {
    const { result } = renderHook(() => useDraftManager())

    act(() => {
      for (let i = 0; i < 15; i++) {
        result.current.saveDraft(baseData)
      }
    })

    expect(result.current.drafts).toHaveLength(10)
  })

  it('the most-recently saved draft appears at index 0', () => {
    const { result } = renderHook(() => useDraftManager())

    let last!: DraftEntry
    act(() => {
      for (let i = 0; i < 3; i++) {
        last = result.current.saveDraft(baseData)
      }
    })

    expect(result.current.drafts[0].id).toBe(last.id)
  })

  it('cap is maintained on top of TTL pruning', () => {
    const now = Date.now()
    vi.setSystemTime(now)

    // Pre-load 8 fresh drafts
    const existing = Array.from({ length: 8 }, (_, i) =>
      makeEntry(new Date(now - (i + 1) * 1_000).toISOString()),
    )
    writeDrafts(existing)

    const { result } = renderHook(() => useDraftManager())

    act(() => {
      // Save 4 more → should cap at 10
      for (let i = 0; i < 4; i++) {
        result.current.saveDraft(baseData)
      }
    })

    expect(result.current.drafts).toHaveLength(10)
  })
})

// ── useDraftManager — saveDraft / deleteDraft / getDraftById ───────────────

describe('useDraftManager — CRUD', () => {
  it('saveDraft stores the entry and returns it', () => {
    const { result } = renderHook(() => useDraftManager())

    let saved!: DraftEntry
    act(() => {
      saved = result.current.saveDraft(baseData)
    })

    expect(result.current.drafts[0].id).toBe(saved.id)
  })

  it('deleteDraft removes the correct entry', () => {
    const { result } = renderHook(() => useDraftManager())

    let entry!: DraftEntry
    act(() => {
      entry = result.current.saveDraft(baseData)
    })

    act(() => {
      result.current.deleteDraft(entry.id)
    })

    expect(result.current.drafts.find((d) => d.id === entry.id)).toBeUndefined()
  })

  it('getDraftById returns the correct entry', () => {
    const { result } = renderHook(() => useDraftManager())

    let entry!: DraftEntry
    act(() => {
      entry = result.current.saveDraft(baseData)
    })

    expect(result.current.getDraftById(entry.id)?.id).toBe(entry.id)
  })

  it('getDraftById returns undefined for unknown ids', () => {
    const { result } = renderHook(() => useDraftManager())
    expect(result.current.getDraftById('no-such-id')).toBeUndefined()
  })
})
