import { supabase } from './supabase'

export type RoomGameId =
  | 'superleague'
  | 'goli-fighter'
  | 'cricket-auction'
  | 'live-auction'
  | 'doura-baagh'

export interface GameRoom {
  id: string
  code: string
  game_id: RoomGameId
  host_id: string | null
  status: 'lobby' | 'active' | 'finished'
  max_players: number
  created_at: string
}

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return out
}

export async function createGameRoom(params: {
  gameId: RoomGameId
  hostId: string
  maxPlayers?: number
}): Promise<GameRoom> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const code = generateRoomCode()
  const { data, error } = await supabase
    .from('rooms')
    .insert({
      code,
      game_id: params.gameId,
      host_id: params.hostId,
      max_players: params.maxPlayers ?? 10,
      status: 'lobby',
    })
    .select()
    .single()

  if (error) throw error
  return data as GameRoom
}

export async function findRoomByCode(code: string): Promise<GameRoom | null> {
  if (!supabase) return null
  const normalized = code.trim().toUpperCase()
  if (normalized.length !== 6) return null
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', normalized)
    .maybeSingle()
  if (error) return null
  return (data as GameRoom) ?? null
}
