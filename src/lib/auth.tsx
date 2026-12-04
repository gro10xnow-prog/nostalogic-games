import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'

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

const EMPTY_BALANCES: WalletBalances = {
  purchased_credits: 0,
  won_credits: 0,
  bonus_credits: 0,
  total_credits: 0,
}

interface AuthContextValue {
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

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<PlayerProfile | null>(null)
  const [balances, setBalances] = useState<WalletBalances>(EMPTY_BALANCES)
  const [loading, setLoading] = useState<boolean>(Boolean(supabase))

  const loadAccountData = useCallback(async (uid: string) => {
    if (!supabase) return

    const [profileRes, balanceRes] = await Promise.all([
      supabase
        .from('players')
        .select('id, display_name, email, phone_number, phone_verified, role')
        .eq('id', uid)
        .maybeSingle(),
      supabase
        .from('player_wallet_balances')
        .select(
          'purchased_credits, won_credits, bonus_credits, total_credits',
        )
        .eq('player_id', uid)
        .maybeSingle(),
    ])

    if (profileRes.data) {
      setProfile(profileRes.data as PlayerProfile)
    }
    if (balanceRes.data) {
      setBalances(balanceRes.data as WalletBalances)
    } else {
      setBalances(EMPTY_BALANCES)
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session?.user) {
        loadAccountData(data.session.user.id).finally(() => {
          if (active) setLoading(false)
        })
      } else {
        setLoading(false)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession)
        if (nextSession?.user) {
          void loadAccountData(nextSession.user.id)
        } else {
          setProfile(null)
          setBalances(EMPTY_BALANCES)
        }
      },
    )

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [loadAccountData])

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase) throw new Error('Supabase is not configured.')
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error
    },
    [],
  )

  const signUpWithEmail = useCallback(
    async (params: {
      email: string
      password: string
      displayName: string
      phoneNumber?: string
    }) => {
      if (!supabase) throw new Error('Supabase is not configured.')
      const { data, error } = await supabase.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          data: {
            full_name: params.displayName.trim(),
          },
        },
      })
      if (error) throw error

      const phone = params.phoneNumber?.trim()
      if (data.user && data.session && phone) {
        await supabase
          .from('players')
          .update({
            phone_number: phone,
            display_name: params.displayName.trim(),
          })
          .eq('id', data.user.id)
      }

      if (data.user && data.session) {
        await loadAccountData(data.user.id)
      }

      return { needsEmailConfirm: Boolean(data.user && !data.session) }
    },
    [loadAccountData],
  )

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setProfile(null)
    setBalances(EMPTY_BALANCES)
  }, [])

  const refreshAccount = useCallback(async () => {
    if (session?.user) {
      await loadAccountData(session.user.id)
    }
  }, [loadAccountData, session?.user])

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        profile,
        balances,
        loading,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
