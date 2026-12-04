import { useState, type FormEvent } from 'react'
import { Loader2, LogIn, UserPlus, X } from 'lucide-react'
import { useAuth } from '../lib/useAuth'

interface AuthModalProps {
  open: boolean
  onClose: () => void
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password)
        onClose()
      } else {
        if (!displayName.trim()) {
          setError('Enter a player name.')
          setBusy(false)
          return
        }
        const res = await signUpWithEmail({
          email,
          password,
          displayName,
          phoneNumber,
        })
        if (res.needsEmailConfirm) {
          setNotice(
            'Account created! Check your email to confirm, then sign in.',
          )
        } else {
          onClose()
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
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

        <p className="text-xs font-bold tracking-[0.2em] text-[#E93A7D] uppercase">
          Nostalogic Account
        </p>
        <h3
          id="auth-modal-title"
          className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#241E33]"
        >
          {mode === 'signin' ? 'Sign in' : 'Create Player Account'}
        </h3>
        <p className="mt-1 text-sm text-[#241E33]/80">
          {mode === 'signup'
            ? 'New players receive a 50-credit starter grant automatically.'
            : 'Welcome back to Nostalogic Games.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === 'signup' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-bold tracking-[0.1em] text-[#241E33] uppercase">
                  Player Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. DhakaChamp"
                  className="w-full rounded-[10px] border-2 border-[#241E33] bg-white px-3.5 py-2.5 text-[15px] text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#E93A7D] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold tracking-[0.1em] text-[#241E33] uppercase">
                  Phone Number{' '}
                  <span className="font-normal text-[#241E33]/55 normal-case">
                    (Optional · OTP-ready)
                  </span>
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-[10px] border-2 border-[#241E33] bg-white px-3.5 py-2.5 text-[15px] text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#E93A7D] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold tracking-[0.1em] text-[#241E33] uppercase">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-[10px] border-2 border-[#241E33] bg-white px-3.5 py-2.5 text-[15px] text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#E93A7D] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold tracking-[0.1em] text-[#241E33] uppercase">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              className="w-full rounded-[10px] border-2 border-[#241E33] bg-white px-3.5 py-2.5 text-[15px] text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#E93A7D] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-[#E93A7D] bg-[#FFE3EE] px-3 py-2 text-xs font-semibold text-[#E93A7D]">
              {error}
            </p>
          )}
          {notice && (
            <p className="rounded-lg border border-[#2FA84F] bg-[#E7F6EC] px-3 py-2 text-xs font-semibold text-[#2FA84F]">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-festival btn-festival-pink mt-2 w-full px-4 py-2.5 text-sm uppercase disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'signin' ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
          </button>
        </form>

        <div className="mt-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void signInWithGoogle()}
            className="btn-festival btn-festival-teal w-full px-4 py-2 text-xs uppercase"
          >
            Continue with Google
          </button>
        </div>

        <div className="mt-4 text-center text-xs text-[#241E33]/75">
          {mode === 'signin' ? (
            <>
              New here?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setError(null)
                }}
                className="cursor-pointer font-bold text-[#0E7C7B] hover:underline"
              >
                Create an account (+50 starter credits)
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setError(null)
                }}
                className="cursor-pointer font-bold text-[#0E7C7B] hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
