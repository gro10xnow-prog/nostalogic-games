import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

export interface PlayerProfile {
  id: string
  display_name: string
  email: string | null
  phone_number: string | null
  phone_verified: boolean
  role: 'player' | 'admin'
}

export interface WalletBalances {
  purchased_credits: number
  won_credits: number
  bonus_credits: number
  total_credits: number
}

export const EMPTY_BALANCES: WalletBalances = {
  purchased_credits: 0,
  won_credits: 0,
  bonus_credits: 0,
  total_credits: 0,
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: PlayerProfile | null
  balances: WalletBalances
  loading: boolean
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (params: {
    email: string
    password: string
    displayName: string
    phoneNumber?: string
  }) => Promise<{ needsEmailConfirm: boolean }>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  refreshAccount: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
