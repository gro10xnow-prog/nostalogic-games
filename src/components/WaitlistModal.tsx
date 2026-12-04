import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, X } from 'lucide-react'
import type { GameEntry } from '../data/games'
import {
  getWaitlistEntry,
  subscribeToWaitlist,
  type WaitlistRecord,
} from '../lib/waitlist'

interface WaitlistModalProps {
  game: GameEntry | null
  onClose: () => void
}

export function WaitlistModal({ game, onClose }: WaitlistModalProps) {
  const gameId = game?.waitlistModalGameId
  const [savedEntry, setSavedEntry] = useState<WaitlistRecord | null>(() =>
    gameId ? getWaitlistEntry(gameId) : null,
  )
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!game) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [game, onClose])

  if (!game || !gameId) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedContact = contact.trim()
    if (!trimmedName || !trimmedContact) {
      setError('Enter your name and an email or WhatsApp number.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const record = await subscribeToWaitlist(gameId, {
        name: trimmedName,
        contact: trimmedContact,
      })
      setSavedEntry(record)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save waitlist entry.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241E33]/55 p-5 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-[420px] rounded-[20px] border-2 border-[#241E33] bg-[#FFFBF2] p-[26px] text-[#241E33] shadow-[6px_6px_0_#241E33]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 cursor-pointer rounded-lg p-1.5 text-[#241E33]/75 transition hover:bg-[#FFE3EE] hover:text-[#E93A7D]"
        >
          <X className="h-5 w-5" />
        </button>

        {savedEntry ? (
          <div className="py-3 text-center">
            <CheckCircle2
              className="mx-auto h-11 w-11 text-[#2FA84F]"
              aria-hidden="true"
            />
            <h3
              id="waitlist-modal-title"
              className="mt-3 font-display text-2xl font-extrabold text-[#241E33]"
            >
              You&apos;re on the list.
            </h3>
            <p className="mt-1.5 text-sm text-[#241E33]/80">
              We will reach out as soon as {game.title} opens.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-festival btn-festival-pink mt-5 w-full px-4 py-2.5 text-sm uppercase"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold tracking-[0.2em] text-[#E93A7D] uppercase">
              Partner &amp; Early Access Waitlist
            </p>
            <h3
              id="waitlist-modal-title"
              className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#241E33]"
            >
              Join the RYZE waitlist
            </h3>
            <p className="mt-1 text-sm text-[#241E33]/80">
              Partners and early players — leave your details and we will call
              you first.
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
              <div>
                <label
                  htmlFor="waitlist-name"
                  className="mb-1.5 block text-xs font-bold tracking-[0.1em] text-[#241E33] uppercase"
                >
                  Your Name
                </label>
                <input
                  id="waitlist-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (error) setError(null)
                  }}
                  placeholder="Your name"
                  className="w-full rounded-[10px] border-2 border-[#241E33] bg-white px-3.5 py-2.5 text-[15px] text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#E93A7D] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="waitlist-contact"
                  className="mb-1.5 block text-xs font-bold tracking-[0.1em] text-[#241E33] uppercase"
                >
                  Email or WhatsApp
                </label>
                <input
                  id="waitlist-contact"
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value)
                    if (error) setError(null)
                  }}
                  placeholder="you@example.com or 01XXXXXXXXX"
                  className="w-full rounded-[10px] border-2 border-[#241E33] bg-white px-3.5 py-2.5 text-[15px] text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#E93A7D] focus:outline-none"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-[#E93A7D] bg-[#FFE3EE] px-3 py-2 text-xs font-semibold text-[#E93A7D]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-festival btn-festival-pink mt-2 w-full px-4 py-2.5 text-sm uppercase disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Join Waitlist</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
