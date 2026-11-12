export type WaitlistGameId = 'cricket-auction-league' | 'live-auction-events'

export interface WaitlistPayload {
  name: string
  contact: string
}

export interface WaitlistRecord extends WaitlistPayload {
  gameId: WaitlistGameId
  subscribedAt: string
}

export const WAITLIST_KEY_PREFIX = 'nostalogic_waitlist_'

export function getWaitlistStorageKey(gameId: string): string {
  return `${WAITLIST_KEY_PREFIX}${gameId}`
}

export function getWaitlistEntry(gameId: string): WaitlistRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null
  }
  try {
    const raw = window.localStorage.getItem(getWaitlistStorageKey(gameId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WaitlistRecord>
    if (
      typeof parsed.name === 'string' &&
      typeof parsed.contact === 'string' &&
      parsed.name.trim().length > 0 &&
      parsed.contact.trim().length > 0
    ) {
      return {
        gameId: gameId as WaitlistGameId,
        name: parsed.name,
        contact: parsed.contact,
        subscribedAt:
          typeof parsed.subscribedAt === 'string'
            ? parsed.subscribedAt
            : new Date().toISOString(),
      }
    }
    return null
  } catch {
    return null
  }
}

export function subscribeToWaitlist(
  gameId: WaitlistGameId,
  payload: WaitlistPayload,
): WaitlistRecord {
  const name = payload.name.trim()
  const contact = payload.contact.trim()

  if (!name || !contact) {
    throw new Error('Name and phone or email are required.')
  }

  const record: WaitlistRecord = {
    gameId,
    name,
    contact,
    subscribedAt: new Date().toISOString(),
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(
      getWaitlistStorageKey(gameId),
      JSON.stringify(record),
    )
  }

  return record
}
