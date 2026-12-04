import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Ban,
  CheckCircle2,
  Coins,
  ExternalLink,
  Layers,
  Loader2,
  LogIn,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../lib/useAuth'
import {
  CREDIT_PACKS,
  PAYMENT_CHANNELS,
  approveTopupAdmin,
  buildWhatsAppProofUrl,
  createTopupRequest,
  fetchMyLedger,
  fetchMyTopupRequests,
  fetchPendingTopupsAdmin,
  type CreditPack,
  type TopupMethod,
  type TopupRequest,
  type WalletLedgerEntry,
} from '../lib/wallet'

const WALLET_GUARDRAILS = [
  'No cash-out',
  'No player-to-player transfers',
  'No pay-to-win',
] as const

interface OneWalletSectionProps {
  onOpenAuth: () => void
}

export function OneWalletSection({ onOpenAuth }: OneWalletSectionProps) {
  const { user, profile, balances, refreshAccount } = useAuth()
  const [selectedPack, setSelectedPack] = useState<CreditPack>(CREDIT_PACKS[0])
  const [method, setMethod] = useState<TopupMethod>('bkash')
  const [trxId, setTrxId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [latestRequest, setLatestRequest] = useState<TopupRequest | null>(null)
  const [myRequests, setMyRequests] = useState<TopupRequest[]>([])
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([])
  const [adminQueue, setAdminQueue] = useState<TopupRequest[]>([])
  const [approvingId, setApprovingId] = useState<string | null>(null)

  const loadWalletDetails = useCallback(async () => {
    if (!user) {
      setMyRequests([])
      setLedger([])
      setAdminQueue([])
      return
    }
    const [reqs, entries] = await Promise.all([
      fetchMyTopupRequests(user.id),
      fetchMyLedger(user.id),
    ])
    setMyRequests(reqs)
    setLedger(entries)

    if (profile?.role === 'admin') {
      const pending = await fetchPendingTopupsAdmin()
      setAdminQueue(pending)
    }
  }, [profile?.role, user])

  useEffect(() => {
    if (!user) return
    let active = true
    const uid = user.id
    const isAdmin = profile?.role === 'admin'

    Promise.all([
      fetchMyTopupRequests(uid),
      fetchMyLedger(uid),
      isAdmin ? fetchPendingTopupsAdmin() : Promise.resolve([]),
    ]).then(([reqs, entries, pending]) => {
      if (!active) return
      setMyRequests(reqs)
      setLedger(entries)
      setAdminQueue(pending)
    })

    return () => {
      active = false
    }
  }, [profile?.role, user])

  const handleCreateTopup = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) {
      onOpenAuth()
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const req = await createTopupRequest({
        playerId: user.id,
        pack: selectedPack,
        method,
        trxId,
      })
      setLatestRequest(req)
      setTrxId('')
      await loadWalletDetails()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create top-up request.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleApprove = async (reqId: string) => {
    setApprovingId(reqId)
    try {
      await approveTopupAdmin(reqId)
      await Promise.all([refreshAccount(), loadWalletDetails()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed.')
    } finally {
      setApprovingId(null)
    }
  }

  const creditBuckets = [
    {
      name: 'Purchased',
      value: balances.purchased_credits,
      icon: Wallet,
    },
    {
      name: 'Won',
      value: balances.won_credits,
      icon: Sparkles,
    },
    {
      name: 'Bonus',
      value: balances.bonus_credits,
      icon: Layers,
    },
  ] as const

  return (
    <section
      id="one-wallet"
      aria-labelledby="one-wallet-heading"
      className="relative border-t border-white/10 py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/12 bg-[#0B111C]/90 bg-grid-fine p-5 sm:p-8 lg:p-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00DF89]/35 bg-[#00DF89]/10 px-3 py-1 font-display text-xs font-semibold tracking-wider text-[#00DF89] uppercase">
                <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>GRO10X Credit Standard</span>
              </div>

              <h2
                id="one-wallet-heading"
                className="mt-4 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl"
              >
                ONE WALLET
              </h2>

              <p className="mt-4 text-base leading-relaxed text-white/85 sm:text-lg">
                One wallet across every Nostalogic game on the GRO10X credit
                standard (1 credit = ৳2).
              </p>

              <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
                Three kinds of credits — Purchased, Won, Bonus — in one balance.
                Every new player starts with a 50-credit starter grant sized for
                one full first experience.
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-[#00F0FF]/35 bg-[#070B12]/90 px-5 py-4 lg:min-w-[240px]">
              <p className="font-display text-xs font-semibold tracking-widest text-[#00F0FF] uppercase">
                {user ? 'Your Balance' : 'Credit Standard'}
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                {user ? `${balances.total_credits} Cr` : '1 credit = ৳2'}
              </p>
              {user ? (
                <p className="mt-1 text-xs text-white/60">
                  ≈ ৳{balances.total_credits * 2} value
                </p>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#00DF89] px-3.5 py-2 font-display text-xs font-bold tracking-wider text-[#070B12] uppercase transition hover:bg-[#00F0FF]"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign in · Claim 50 Cr</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {creditBuckets.map((credit) => {
              const Icon = credit.icon
              return (
                <div
                  key={credit.name}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#070B12]/80 px-4 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#00DF89]/30 bg-[#00DF89]/10 text-[#00DF89]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-semibold tracking-wide text-white uppercase">
                      {credit.name}
                    </span>
                  </div>
                  {user && (
                    <span className="font-display text-base font-bold text-[#00F0FF]">
                      {credit.value}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {user && (
            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-white/10 pt-8 lg:grid-cols-2">
              {/* Manual Top-Up + WhatsApp Verification */}
              <div className="rounded-xl border border-white/12 bg-[#070B12]/90 p-5">
                <p className="font-display text-xs font-semibold tracking-widest text-[#00F0FF] uppercase">
                  Manual Top-Up · bKash / Nagad / WhatsApp
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-white">
                  Add Purchased Credits
                </h3>
                <p className="mt-1 text-xs text-white/65">
                  Send Money to{' '}
                  <span className="text-white/90">
                    {method === 'nagad'
                      ? PAYMENT_CHANNELS.nagadNumber
                      : PAYMENT_CHANNELS.bkashNumber}
                  </span>
                  , then enter your TrxID or send proof on WhatsApp.
                </p>

                <form onSubmit={handleCreateTopup} className="mt-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {CREDIT_PACKS.map((pack) => {
                      const active = pack.id === selectedPack.id
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => setSelectedPack(pack)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-2 text-center transition ${
                            active
                              ? 'border-[#00DF89] bg-[#00DF89]/15 text-white'
                              : 'border-white/12 bg-white/5 text-white/75 hover:border-white/25'
                          }`}
                        >
                          <div className="font-display text-xs font-bold">
                            {pack.credits} Cr
                          </div>
                          <div className="text-[11px] text-white/65">
                            ৳{pack.bdt}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['bkash', 'nagad', 'whatsapp'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-display text-xs font-semibold uppercase transition ${
                          method === m
                            ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#00F0FF]'
                            : 'border-white/12 bg-white/5 text-white/70 hover:border-white/25'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-white/70">
                      TrxID (optional if sending screenshot on WhatsApp)
                    </label>
                    <input
                      type="text"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="e.g. BKA9X2M7Q1"
                      className="w-full rounded-lg border border-white/15 bg-[#0B111C] px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#00F0FF] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-rose-300">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#00DF89] px-4 py-2.5 font-display text-xs font-bold tracking-wider text-[#070B12] uppercase transition hover:bg-[#00F0FF] disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Generate Reference & Submit</span>
                  </button>
                </form>

                {latestRequest && (
                  <div className="mt-4 rounded-lg border border-[#00DF89]/40 bg-[#00DF89]/10 p-3.5 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#00DF89]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Request Created · Ref: {latestRequest.reference_code}
                      </span>
                    </div>
                    <p className="mt-1 text-white/80">
                      {latestRequest.pack_credits} Credits (৳
                      {latestRequest.amount_bdt}) · Status:{' '}
                      <span className="uppercase">{latestRequest.status}</span>
                    </p>
                    <a
                      href={buildWhatsAppProofUrl({
                        referenceCode: latestRequest.reference_code,
                        credits: latestRequest.pack_credits,
                        bdt: latestRequest.amount_bdt,
                        method: latestRequest.payment_method,
                        trxId: latestRequest.trx_id ?? undefined,
                        playerEmail: profile?.email ?? user.email,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#00DF89] px-3 py-1.5 font-display text-[11px] font-bold tracking-wider text-[#070B12] uppercase hover:bg-[#00F0FF]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Send Proof on WhatsApp</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Recent Activity & Pending Top-Ups */}
              <div className="space-y-4 rounded-xl border border-white/12 bg-[#070B12]/90 p-5">
                <div>
                  <p className="font-display text-xs font-semibold tracking-widest text-[#00DF89] uppercase">
                    Recent Ledger
                  </p>
                  {ledger.length === 0 ? (
                    <p className="mt-2 text-xs text-white/55">
                      No wallet activity yet.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {ledger.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2"
                        >
                          <span className="text-white/85">
                            {item.reason.replace(/_/g, ' ')}{' '}
                            <span className="text-white/45 uppercase">
                              ({item.bucket})
                            </span>
                          </span>
                          <span
                            className={`font-display font-bold ${
                              item.delta > 0
                                ? 'text-[#00DF89]'
                                : 'text-rose-400'
                            }`}
                          >
                            {item.delta > 0 ? `+${item.delta}` : item.delta} Cr
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {myRequests.length > 0 && (
                  <div className="border-t border-white/10 pt-4">
                    <p className="font-display text-xs font-semibold tracking-widest text-white/60 uppercase">
                      Your Top-Up Requests
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {myRequests.map((req) => (
                        <li
                          key={req.id}
                          className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2"
                        >
                          <span>
                            {req.reference_code} · {req.pack_credits} Cr (৳
                            {req.amount_bdt})
                          </span>
                          <span className="font-display text-[11px] font-semibold uppercase text-[#00F0FF]">
                            {req.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {profile?.role === 'admin' && adminQueue.length > 0 && (
                  <div className="border-t border-white/10 pt-4">
                    <p className="font-display text-xs font-semibold tracking-widest text-amber-300 uppercase">
                      Admin Approval Queue ({adminQueue.length})
                    </p>
                    <ul className="mt-2 space-y-2 text-xs">
                      {adminQueue.map((req) => (
                        <li
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-amber-400/5 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-white">
                              {req.reference_code} · {req.pack_credits} Cr (৳
                              {req.amount_bdt})
                            </div>
                            <div className="text-white/60">
                              {req.payment_method.toUpperCase()} · TrxID:{' '}
                              {req.trx_id || 'WhatsApp'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={approvingId === req.id}
                            onClick={() => void handleApprove(req.id)}
                            className="shrink-0 cursor-pointer rounded-md bg-[#00DF89] px-2.5 py-1 font-display text-[11px] font-bold text-[#070B12] uppercase hover:bg-[#00F0FF] disabled:opacity-50"
                          >
                            {approvingId === req.id ? 'Approving...' : 'Approve'}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 border-t border-white/10 pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wider text-white/60 uppercase">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[#00DF89]"
                  aria-hidden="true"
                />
                <span>Rules</span>
              </span>
              {WALLET_GUARDRAILS.map((rule) => (
                <span
                  key={rule}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/85 sm:text-sm"
                >
                  <Ban
                    className="h-3.5 w-3.5 shrink-0 text-[#00F0FF]"
                    aria-hidden="true"
                  />
                  <span>{rule}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
