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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0B111C] p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="font-display text-xs font-semibold tracking-widest text-[#00DF89] uppercase">
          Nostalogic Account
        </p>
        <h3
          id="auth-modal-title"
          className="mt-1 font-display text-xl font-bold tracking-tight"
        >
          {mode === 'signin'
            ? 'Sign in to One Wallet'
            : 'Create Player Account'}
        </h3>
        <p className="mt-1 text-xs text-white/65">
          {mode === 'signup'
            ? 'New players receive a 50-credit starter grant automatically.'
            : 'Access your unified balance across all Nostalogic games.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          {mode === 'signup' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/75">
                  Player Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. DhakaChamp"
                  className="w-full rounded-lg border border-white/15 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#00DF89] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/75">
                  Phone Number <span className="text-white/40">(Optional · OTP-ready)</span>
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-lg border border-white/15 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#00DF89] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-white/75">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-white/15 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#00DF89] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-white/75">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              className="w-full rounded-lg border border-white/15 bg-[#070B12] px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#00DF89] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
          {notice && (
            <p className="rounded-lg border border-[#00DF89]/35 bg-[#00DF89]/10 px-3 py-2 text-xs text-[#00DF89]">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00DF89] px-4 py-2.5 font-display text-xs font-bold tracking-wider text-[#070B12] uppercase transition hover:bg-[#00F0FF] disabled:opacity-60"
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
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white/90 transition hover:border-white/30 hover:bg-white/10"
          >
            Continue with Google
          </button>
        </div>

        <div className="mt-4 text-center text-xs text-white/65">
          {mode === 'signin' ? (
            <>
              New here?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setError(null)
                }}
                className="font-semibold text-[#00F0FF] hover:underline"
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
                className="font-semibold text-[#00F0FF] hover:underline"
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
