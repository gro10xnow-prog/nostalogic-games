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
        className="mt-4 flex items-start gap-2.5 rounded-xl border-2 border-[#2FA84F] bg-[#E7F6EC] px-3.5 py-3 text-sm text-[#241E33]"
      >
        <CheckCircle2
          className="mt-0.5 h-4 w-4 shrink-0 text-[#2FA84F]"
          aria-hidden="true"
        />
        <p className="min-w-0 font-medium break-words leading-snug">
          {`You're on the list for ${gameTitle}.`}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-2.5">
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
            className="w-full min-w-0 rounded-xl border-2 border-[#241E33] bg-[#FFFBF2] px-3 py-2 text-sm text-[#241E33] placeholder:text-[#241E33]/45 focus:border-[#E93A7D] focus:outline-none"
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
            className="w-full min-w-0 rounded-xl border-2 border-[#241E33] bg-[#FFFBF2] px-3 py-2 text-sm text-[#241E33] placeholder:text-[#241E33]/45 focus:border-[#E93A7D] focus:outline-none"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs font-semibold text-[#E93A7D]">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="btn-festival btn-festival-teal w-full px-4 py-2 text-xs uppercase disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{submitting ? 'Saving...' : 'Notify me'}</span>
      </button>
    </form>
  )
}
