import { supabase } from './supabase'

export interface CreditPack {
  id: string
  credits: number
  bdt: number
  label: string
}

export const CREDIT_PACKS: readonly CreditPack[] = [
  { id: 'starter', credits: 50, bdt: 100, label: '50 Credits · ৳100' },
  { id: 'arena', credits: 150, bdt: 300, label: '150 Credits · ৳300' },
  { id: 'champion', credits: 500, bdt: 1000, label: '500 Credits · ৳1,000' },
] as const

export const PAYMENT_CHANNELS = {
  whatsappDigits:
    (import.meta.env.VITE_STUDIO_WHATSAPP as string | undefined) ??
    '8801708459008',
  bkashNumber:
    (import.meta.env.VITE_STUDIO_BKASH as string | undefined) ??
    '01708-459008 (bKash Send Money)',
  nagadNumber:
    (import.meta.env.VITE_STUDIO_NAGAD as string | undefined) ??
    '01708-459008 (Nagad Send Money)',
}

export type TopupMethod = 'bkash' | 'nagad' | 'whatsapp'

export interface TopupRequest {
  id: string
  player_id: string
  reference_code: string
  pack_credits: number
  amount_bdt: number
  payment_method: TopupMethod
  trx_id: string | null
  proof_url: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

export interface WalletLedgerEntry {
  id: string
  bucket: 'purchased' | 'won' | 'bonus'
  delta: number
  reason: string
  reference_id: string | null
  created_at: string
}

export function generateTopupReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = 'NG-'
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export function buildWhatsAppProofUrl(params: {
  referenceCode: string
  credits: number
  bdt: number
  method: TopupMethod
  trxId?: string
  playerEmail?: string | null
}): string {
  const lines = [
    'Nostalogic Games — One Wallet Top-Up Proof',
    `Ref: ${params.referenceCode}`,
    `Pack: ${params.credits} Credits (৳${params.bdt})`,
    `Method: ${params.method.toUpperCase()}`,
    params.trxId ? `TrxID: ${params.trxId}` : 'TrxID: (attaching screenshot)',
    params.playerEmail ? `Account: ${params.playerEmail}` : '',
  ].filter(Boolean)

  return `https://wa.me/${PAYMENT_CHANNELS.whatsappDigits}?text=${encodeURIComponent(lines.join('\n'))}`
}

export async function createTopupRequest(params: {
  playerId: string
  pack: CreditPack
  method: TopupMethod
  trxId?: string
}): Promise<TopupRequest> {
  if (!supabase) throw new Error('Supabase is not configured.')

  const referenceCode = generateTopupReference()
  const cleanTrx = params.trxId?.trim() || null

  const { data, error } = await supabase
    .from('topup_requests')
    .insert({
      player_id: params.playerId,
      reference_code: referenceCode,
      pack_credits: params.pack.credits,
      amount_bdt: params.pack.bdt,
      payment_method: params.method,
      trx_id: cleanTrx,
      status: 'pending',
    })
    .select()
    .single()

  if (error) throw error
  return data as TopupRequest
}

export async function fetchMyTopupRequests(
  playerId: string,
): Promise<TopupRequest[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('topup_requests')
    .select('*')
    .eq('player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(5)

  if (error) return []
  return (data ?? []) as TopupRequest[]
}

export async function fetchMyLedger(
  playerId: string,
): Promise<WalletLedgerEntry[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('wallet_ledger')
    .select('id, bucket, delta, reason, reference_id, created_at')
    .eq('player_id', playerId)
    .order('created_at', { ascending: false })
    .limit(8)

  if (error) return []
  return (data ?? []) as WalletLedgerEntry[]
}

export async function fetchPendingTopupsAdmin(): Promise<TopupRequest[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('topup_requests')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })

  if (error) return []
  return (data ?? []) as TopupRequest[]
}

export async function approveTopupAdmin(reqId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('approve_topup_request', {
    req_id: reqId,
  })
  if (error) throw error
}
