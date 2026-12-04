import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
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
  const method: TopupMethod = 'bkash'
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
      name: 'PURCHASED',
      subtitle: 'Bought with bKash / Nagad',
      value: balances.purchased_credits,
      emoji: '💳',
    },
    {
      name: 'WON',
      subtitle: 'Earned by playing and winning',
      value: balances.won_credits,
      emoji: '🏆',
    },
    {
      name: 'BONUS',
      subtitle: 'Starter grant and gifts',
      value: balances.bonus_credits,
      emoji: '🎁',
    },
  ] as const

  return (
    <section
      id="one-wallet"
      aria-labelledby="one-wallet-heading"
      className="py-11 sm:py-14"
    >
      <div className="mx-auto max-w-[1180px] px-5">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[0.24em] text-[#E93A7D] uppercase">
          <span aria-hidden="true">&#128179;</span>
          <span>GRO10X Credit Standard</span>
        </div>

        <h2
          id="one-wallet-heading"
          className="font-display text-[clamp(28px,4vw,42px)] font-extrabold leading-[1.05] text-[#241E33]"
        >
          ONE WALLET
        </h2>

        <p className="mt-3.5 max-w-[640px] text-base leading-[1.65] text-[#241E33]/85">
          One wallet across every Nostalogic game on the GRO10X credit standard
          (1 credit = ৳2). Three kinds of credits — Purchased, Won, Bonus — in
          one balance. Every new player starts with a 50-credit starter grant
          sized for one full first experience.
        </p>

        <div className="festival-panel bg-alpana-dots mt-7 p-5 sm:p-7">
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <div className="rounded-2xl border-2 border-[#241E33] bg-[#0E7C7B] p-5 text-white shadow-[4px_4px_0_#241E33]">
                <p className="text-[11px] font-bold tracking-[0.24em] uppercase opacity-85">
                  {user ? 'Your Balance' : 'Credit Standard'}
                </p>
                <p className="mt-2 mb-4 font-display text-[30px] font-extrabold leading-none whitespace-nowrap">
                  {user ? `${balances.total_credits} Cr` : '1 credit = ৳2'}
                </p>

                {user ? (
                  <p className="text-xs font-medium text-white/85">
                    ≈ ৳{balances.total_credits * 2} total value across all games
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="btn-festival btn-festival-marigold w-full px-4 py-2.5 text-sm uppercase"
                    >
                      <span aria-hidden="true">&#10142;</span>
                      <span>Sign in · Claim 50 Cr</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="btn-festival btn-festival-ghost-white w-full px-4 py-2.5 text-sm uppercase"
                    >
                      <span aria-hidden="true">&#128179;</span>
                      <span>Top Up Credits (bKash)</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-5 grid gap-3">
                {creditBuckets.map((credit) => (
                  <div
                    key={credit.name}
                    className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#241E33] bg-white px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-[#E7F6EC] text-[17px]"
                      >
                        {credit.emoji}
                      </span>
                      <div className="min-w-0">
                        <b className="block font-display text-[15px] tracking-[0.05em] text-[#241E33]">
                          {credit.name}
                        </b>
                        <span className="block text-[13px] text-[#241E33]/75">
                          {credit.subtitle}
                        </span>
                      </div>
                    </div>
                    {user && (
                      <span className="shrink-0 font-display text-lg font-extrabold text-[#0E7C7B]">
                        {credit.value} Cr
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[0.24em] text-[#0E7C7B] uppercase">
                <span aria-hidden="true">&#128737;</span>
                <span>Rules</span>
              </div>
              <p className="text-[15px] leading-[1.65] text-[#241E33]/85">
                Spending always draws Won credits first, then Bonus, then
                Purchased — so winnings get used before money you paid.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {WALLET_GUARDRAILS.map((rule) => (
                  <span
                    key={rule}
                    className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#241E33] bg-white px-3 py-1.5 text-xs font-semibold text-[#241E33]"
                  >
                    <span aria-hidden="true">&#10005;</span>
                    <span>{rule}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {user && (
            <div className="mt-7 grid grid-cols-1 gap-6 border-t-2 border-[#241E33]/15 pt-7 lg:grid-cols-2">
              {/* Manual Top-Up + WhatsApp Verification */}
              <div className="rounded-2xl border-2 border-[#241E33] bg-white p-5">
                <p className="text-xs font-bold tracking-[0.18em] text-[#0E7C7B] uppercase">
                  Manual Top-Up · bKash + WhatsApp Proof
                </p>
                <h3 className="mt-1 font-display text-xl font-extrabold text-[#241E33]">
                  Add Purchased Credits
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#241E33]/75">
                  Send Money via bKash to{' '}
                  <strong className="font-bold text-[#241E33]">
                    {PAYMENT_CHANNELS.bkashNumber}
                  </strong>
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
                          className={`cursor-pointer rounded-xl border-2 px-2.5 py-2 text-center transition ${
                            active
                              ? 'border-[#241E33] bg-[#FF9F1C] text-[#241E33] shadow-[2px_2px_0_#241E33]'
                              : 'border-[#241E33]/25 bg-[#FFFBF2] text-[#241E33]/80 hover:border-[#241E33]'
                          }`}
                        >
                          <div className="font-display text-sm font-extrabold">
                            {pack.credits} Cr
                          </div>
                          <div className="text-[11px] font-semibold">
                            ৳{pack.bdt}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  <div className="rounded-xl border-[1.5px] border-[#0E7C7B] bg-[#0E7C7B]/10 px-3 py-2 text-center font-display text-xs font-bold tracking-wide text-[#0E7C7B] uppercase">
                    bKash Send Money · 01708-459008
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#241E33]/80">
                      TrxID (optional if sending screenshot on WhatsApp)
                    </label>
                    <input
                      type="text"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="e.g. BKA9X2M7Q1"
                      className="w-full rounded-xl border-2 border-[#241E33] bg-[#FFFBF2] px-3 py-2 text-sm text-[#241E33] placeholder:text-[#241E33]/40 focus:border-[#0E7C7B] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p className="rounded-lg border border-[#E93A7D] bg-[#FFE3EE] px-3 py-2 text-xs font-semibold text-[#E93A7D]">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-festival btn-festival-pink w-full px-4 py-2.5 text-sm uppercase disabled:opacity-60"
                  >
                    {submitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Generate Reference &amp; Submit</span>
                  </button>
                </form>

                {latestRequest && (
                  <div className="mt-4 rounded-xl border-2 border-[#2FA84F] bg-[#E7F6EC] p-3.5 text-xs text-[#241E33]">
                    <div className="flex items-center gap-2 font-bold text-[#2FA84F]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        Request Created · Ref: {latestRequest.reference_code}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-[#241E33]/85">
                      {latestRequest.pack_credits} Credits (৳
                      {latestRequest.amount_bdt}) · Status:{' '}
                      <span className="font-bold uppercase">
                        {latestRequest.status}
                      </span>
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
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border-2 border-[#241E33] bg-[#2FA84F] px-3 py-1.5 font-display text-xs font-bold tracking-wider text-white uppercase shadow-[2px_2px_0_#241E33]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Send Proof on WhatsApp</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Recent Activity & Pending Top-Ups */}
              <div className="space-y-4 rounded-2xl border-2 border-[#241E33] bg-white p-5">
                <div>
                  <p className="text-xs font-bold tracking-[0.18em] text-[#0E7C7B] uppercase">
                    Recent Ledger
                  </p>
                  {ledger.length === 0 ? (
                    <p className="mt-2 text-xs text-[#241E33]/65">
                      No wallet activity yet.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {ledger.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between rounded-xl border border-[#241E33]/15 bg-[#FFFBF2] px-3 py-2"
                        >
                          <span className="font-medium text-[#241E33]">
                            {item.reason.replace(/_/g, ' ')}{' '}
                            <span className="text-[#241E33]/55 uppercase">
                              ({item.bucket})
                            </span>
                          </span>
                          <span
                            className={`font-display font-extrabold ${
                              item.delta > 0
                                ? 'text-[#2FA84F]'
                                : 'text-[#E93A7D]'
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
                  <div className="border-t border-[#241E33]/15 pt-4">
                    <p className="text-xs font-bold tracking-[0.18em] text-[#241E33]/70 uppercase">
                      Your Top-Up Requests
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {myRequests.map((req) => (
                        <li
                          key={req.id}
                          className="flex items-center justify-between rounded-xl border border-[#241E33]/15 bg-[#FFFBF2] px-3 py-2"
                        >
                          <span className="font-medium text-[#241E33]">
                            {req.reference_code} · {req.pack_credits} Cr (৳
                            {req.amount_bdt})
                          </span>
                          <span className="font-display text-[11px] font-extrabold text-[#0E7C7B] uppercase">
                            {req.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {profile?.role === 'admin' && adminQueue.length > 0 && (
                  <div className="border-t border-[#241E33]/15 pt-4">
                    <p className="text-xs font-bold tracking-[0.18em] text-[#E93A7D] uppercase">
                      Admin Approval Queue ({adminQueue.length})
                    </p>
                    <ul className="mt-2 space-y-2 text-xs">
                      {adminQueue.map((req) => (
                        <li
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#FF9F1C] bg-[#FFF3DC] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#241E33]">
                              {req.reference_code} · {req.pack_credits} Cr (৳
                              {req.amount_bdt})
                            </div>
                            <div className="text-[#241E33]/70">
                              {req.payment_method.toUpperCase()} · TrxID:{' '}
                              {req.trx_id || 'WhatsApp'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={approvingId === req.id}
                            onClick={() => void handleApprove(req.id)}
                            className="shrink-0 cursor-pointer rounded-lg border-2 border-[#241E33] bg-[#2FA84F] px-2.5 py-1 font-display text-[11px] font-bold text-white uppercase shadow-[2px_2px_0_#241E33] disabled:opacity-50"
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
        </div>
      </div>
    </section>
  )
}
