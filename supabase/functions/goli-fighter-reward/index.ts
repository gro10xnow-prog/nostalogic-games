import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_MODES = new Set(['arcade', 'vs', '2p', 'daily', 'tournament']);
const COOLDOWN_MS = 15_000;
const DAILY_CREDIT_CAP = 500;
const MAX_MATCH_CREDITS = 100;
const MIN_MATCH_DURATION_MS = 4_000;
const MAX_SCORE_PER_STAGE = 50_000;
const RANK_ORDER: Record<string, number> = { S: 6, A: 5, B: 4, C: 3, D: 2, E: 1, ROOKIE: 0 };

function pickBestStreetRank(existing: string | null | undefined, incoming: string | null | undefined): string {
  const a = String(existing ?? '').trim().toUpperCase();
  const b = String(incoming ?? '').trim().toUpperCase();
  const sa = Object.prototype.hasOwnProperty.call(RANK_ORDER, a) ? RANK_ORDER[a] : -1;
  const sb = Object.prototype.hasOwnProperty.call(RANK_ORDER, b) ? RANK_ORDER[b] : -1;
  if (sa < 0 && sb < 0) return 'ROOKIE';
  return sa >= sb ? a : b;
}

interface RewardPayload {
  match_key?: unknown;
  mode?: unknown;
  stage?: unknown;
  score?: unknown;
  won?: unknown;
  credits?: unknown;
  street_rank?: unknown;
  room_code?: unknown;
  arcade_clear?: unknown;
  duration_ms?: unknown;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function computeAllowedCredits(
  mode: string,
  stage: number,
  won: boolean,
  requestedCredits: number,
): number {
  let modeCap = 0;
  switch (mode) {
    case 'arcade':
      modeCap = Math.min(MAX_MATCH_CREDITS, stage * 12 + (won ? 20 : 0));
      break;
    case 'vs':
      modeCap = won ? 25 : 5;
      break;
    case '2p':
      modeCap = 15;
      break;
    case 'daily':
      modeCap = won ? 30 : 5;
      break;
    case 'tournament':
      modeCap = won ? 35 : 10;
      break;
    default:
      modeCap = 0;
  }
  return Math.max(0, Math.min(requestedCredits, modeCap, MAX_MATCH_CREDITS));
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return jsonResponse({ error: 'Server configuration error' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing or invalid Authorization header' }, 401);
  }

  // 1. Validate JWT auth using the caller's token
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  // 2. Parse & validate request body
  let payload: RewardPayload;
  try {
    payload = (await req.json()) as RewardPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const matchKey = typeof payload.match_key === 'string' ? payload.match_key.trim() : '';
  if (!matchKey || matchKey.length > 128) {
    return jsonResponse({ error: 'match_key must be a non-empty string (<= 128 chars)' }, 400);
  }

  const mode = typeof payload.mode === 'string' ? payload.mode.trim().toLowerCase() : '';
  if (!VALID_MODES.has(mode)) {
    return jsonResponse({ error: 'Invalid mode; expected arcade, vs, 2p, daily, or tournament' }, 400);
  }

  const stage = payload.stage === undefined ? 1 : Number(payload.stage);
  if (!Number.isInteger(stage) || stage < 1 || stage > 10) {
    return jsonResponse({ error: 'stage must be an integer between 1 and 10' }, 400);
  }

  const score = Number(payload.score ?? 0);
  if (!Number.isInteger(score) || score < 0 || score > 999_999) {
    return jsonResponse({ error: 'score must be an integer between 0 and 999999' }, 400);
  }

  if (score > stage * MAX_SCORE_PER_STAGE) {
    return jsonResponse({ error: 'Score exceeds plausible per-stage cap' }, 400);
  }

  const won = Boolean(payload.won);

  const requestedCredits = Number(payload.credits ?? 0);
  if (!Number.isInteger(requestedCredits) || requestedCredits < 0 || requestedCredits > MAX_MATCH_CREDITS) {
    return jsonResponse({ error: 'credits must be an integer between 0 and 100' }, 400);
  }

  if (score === 0 && requestedCredits > 5) {
    return jsonResponse({ error: 'Invalid score for requested reward' }, 400);
  }

  let durationMs: number | null = null;
  if (payload.duration_ms !== undefined && payload.duration_ms !== null) {
    const parsedDuration = Number(payload.duration_ms);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 0) {
      return jsonResponse({ error: 'duration_ms must be a non-negative number' }, 400);
    }
    durationMs = Math.floor(parsedDuration);
    if (requestedCredits > 0 && durationMs < MIN_MATCH_DURATION_MS) {
      return jsonResponse({ error: 'Match duration too short for reward claim' }, 400);
    }
    if (mode === 'arcade' && stage > 1 && durationMs < stage * MIN_MATCH_DURATION_MS) {
      return jsonResponse({ error: 'Match duration implausible for stage count' }, 400);
    }
  }

  const streetRank =
    typeof payload.street_rank === 'string' && payload.street_rank.trim().length > 0
      ? payload.street_rank.trim().slice(0, 32)
      : null;

  const rawRoom = typeof payload.room_code === 'string' ? payload.room_code.trim().toUpperCase() : '';
  const roomCode = /^[A-Z0-9]{4,6}$/.test(rawRoom) ? rawRoom : null;

  const arcadeClear = Boolean(payload.arcade_clear) || (mode === 'arcade' && won && stage >= 8);
  const award = computeAllowedCredits(mode, stage, won, requestedCredits);

  // 3. Service-role client for idempotency, rate-limiting, ledger, and leaderboard writes
  const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // Check idempotency first so retries return cleanly without triggering rate limits
  const { data: existingMatch, error: existingErr } = await adminClient
    .from('match_results')
    .select('id, credits_awarded')
    .eq('match_key', matchKey)
    .maybeSingle();

  if (existingErr) {
    return jsonResponse({ error: 'Failed to verify match_key' }, 500);
  }

  if (existingMatch) {
    return jsonResponse({
      ok: true,
      awarded: 0,
      duplicate: true,
      match_key: matchKey,
    });
  }

  // 4. Rate-limiting: 15s cooldown & 500 Won/24h cap for goli-fighter
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: recentMatches, error: recentErr } = await adminClient
    .from('match_results')
    .select('credits_awarded, created_at')
    .eq('player_id', user.id)
    .eq('game_id', 'goli-fighter')
    .gte('created_at', since24h)
    .order('created_at', { ascending: false });

  if (recentErr) {
    return jsonResponse({ error: 'Failed to check rate limits' }, 500);
  }

  if (recentMatches && recentMatches.length > 0) {
    const latestMs = new Date(recentMatches[0].created_at).getTime();
    if (Date.now() - latestMs < COOLDOWN_MS) {
      return jsonResponse(
        { error: 'Rate limit exceeded: please wait before claiming another reward.' },
        429,
      );
    }

    const dailyTotal = recentMatches.reduce(
      (sum, row) => sum + (Number(row.credits_awarded) || 0),
      0,
    );
    if (dailyTotal + award > DAILY_CREDIT_CAP) {
      return jsonResponse(
        { error: 'Daily Won credit cap reached for Goli Fighter.' },
        429,
      );
    }
  }

  // 5. Record match_results (unique on match_key)
  const { error: insertMatchErr } = await adminClient.from('match_results').insert({
    player_id: user.id,
    game_id: 'goli-fighter',
    room_code: roomCode,
    match_key: matchKey,
    credits_awarded: award,
    summary: {
      mode,
      stage,
      score,
      won,
      street_rank: streetRank,
      arcade_clear: arcadeClear,
      ...(durationMs !== null ? { duration_ms: durationMs } : {}),
    },
  });

  if (insertMatchErr) {
    if (insertMatchErr.code === '23505') {
      return jsonResponse({
        ok: true,
        awarded: 0,
        duplicate: true,
        match_key: matchKey,
      });
    }
    return jsonResponse({ error: 'Failed to record match result' }, 500);
  }

  // 6. Mint Won credits in wallet_ledger
  if (award > 0) {
    const { error: ledgerErr } = await adminClient.from('wallet_ledger').insert({
      player_id: user.id,
      bucket: 'won',
      delta: award,
      reason: 'goli-fighter_reward',
      reference_id: matchKey,
    });

    if (ledgerErr) {
      return jsonResponse({ error: 'Failed to credit wallet ledger' }, 500);
    }
  }

  // 7. Upsert global goli_leaderboard
  const { data: playerRow } = await adminClient
    .from('players')
    .select('display_name')
    .eq('id', user.id)
    .maybeSingle();

  const { data: boardRow } = await adminClient
    .from('goli_leaderboard')
    .select('top_arcade_score, best_street_rank, arcade_clears, matches_won')
    .eq('player_id', user.id)
    .maybeSingle();

  const displayName =
    (playerRow && typeof playerRow.display_name === 'string' && playerRow.display_name.trim()) ||
    user.email?.split('@')[0] ||
    'Player';

  const nextTopScore = Math.max(
    boardRow?.top_arcade_score ?? 0,
    mode === 'arcade' || mode === 'daily' || mode === 'tournament' ? score : 0,
  );

  const { error: boardErr } = await adminClient.from('goli_leaderboard').upsert(
    {
      player_id: user.id,
      display_name: displayName,
      top_arcade_score: nextTopScore,
      best_street_rank: pickBestStreetRank(boardRow?.best_street_rank, streetRank),
      arcade_clears: (boardRow?.arcade_clears ?? 0) + (arcadeClear ? 1 : 0),
      matches_won: (boardRow?.matches_won ?? 0) + (won ? 1 : 0),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'player_id' },
  );

  if (boardErr) {
    return jsonResponse({ error: 'Reward credited, but leaderboard update failed' }, 500);
  }

  return jsonResponse({
    ok: true,
    awarded: award,
    duplicate: false,
    match_key: matchKey,
  });
});
