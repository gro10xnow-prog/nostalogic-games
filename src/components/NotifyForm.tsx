import { useState, type FormEvent } from 'react'
import { Bell, CheckCircle2 } from 'lucide-react'
import {
  getWaitlistEntry,
  subscribeToWaitlist,
  type WaitlistGameId,
  type WaitlistRecord,
} from '../lib/waitlist'

interface NotifyFormProps {
  gameId: WaitlistGameId
  gameTitle: string
}

export function NotifyForm({ gameId, gameTitle }: NotifyFormProps) {
  const [savedEntry, setSavedEntry] = useState<WaitlistRecord | null>(() =>
    getWaitlistEntry(gameId),
  )
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    const trimmedContact = contact.trim()

    if (!trimmedName || !trimmedContact) {
      setError('Enter your name and a phone number or email.')
      return
    }

    setSubmitting(true)
    try {
      const record = await subscribeToWaitlist(gameId, {
        name: trimmedName,
        contact: trimmedContact,
      })
      setSavedEntry(record)
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save waitlist entry.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (savedEntry) {
    return (
      <div
        role="status"
        className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#00DF89]/40 bg-[#00DF89]/10 px-3.5 py-3 text-sm text-white"
      >
        <CheckCircle2
          className="mt-0.5 h-4 w-4 shrink-0 text-[#00DF89]"
          aria-hidden="true"
        />
        <p className="min-w-0 break-words leading-snug">
          {`You're on the list for ${gameTitle}.`}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${gameId}-name`} className="sr-only">
            Name
          </label>
          <input
            id={`${gameId}-name`}
            name="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Your name"
            className="w-full min-w-0 rounded-lg border border-white/15 bg-[#070B12]/90 px-3 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-[#00F0FF] focus:outline-none"
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${gameId}-contact`} className="sr-only">
            Phone or email
          </label>
          <input
            id={`${gameId}-contact`}
            name="contact"
            type="text"
            autoComplete="email"
            required
            value={contact}
            onChange={(e) => {
              setContact(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Phone or email"
            className="w-full min-w-0 rounded-lg border border-white/15 bg-[#070B12]/90 px-3 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-[#00F0FF] focus:outline-none"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-[#00F0FF]">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#00F0FF]/50 bg-[#00F0FF]/10 px-4 py-2.5 font-display text-xs font-semibold tracking-wider text-[#00F0FF] uppercase transition hover:border-[#00F0FF] hover:bg-[#00F0FF]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F0FF] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{submitting ? 'Saving...' : 'Notify me'}</span>
      </button>
    </form>
  )
}
