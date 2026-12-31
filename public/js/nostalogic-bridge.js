/**
 * Nostalogic Games — Shared Platform Bridge for Static Game Routes
 * Connects /superleague/, /goli-fighter/, /doura-baagh/, /cricket-auction/, /live-auction/
 * to Supabase Auth, One Wallet Won-credit rewards, and Realtime 6-letter Rooms.
 */
(function (global) {
  const SUPABASE_URL = 'https://efknihcqfzcbgpksapyq.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_3awYUXlIB_-MafwIWid0lQ_IPUunGU-';
  const AUTH_STORAGE_KEY = 'sb-efknihcqfzcbgpksapyq-auth-token';

  function getSession() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.access_token ? parsed : null;
    } catch {
      return null;
    }
  }

  function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  async function rest(path, options) {
    const session = getSession();
    const headers = Object.assign(
      {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (session ? session.access_token : SUPABASE_ANON_KEY),
      },
      (options && options.headers) || {},
    );
    const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, Object.assign({}, options, { headers }));
    if (!res.ok) {
      const msg = await res.text().catch(() => res.statusText);
      throw new Error(msg || 'Request failed');
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function claimReward(gameId, credits, matchKey, roomCode, summary) {
    const session = getSession();
    if (!session) return { awarded: 0, signedIn: false };
    try {
      const data = await rest('rpc/claim_match_reward', {
        method: 'POST',
        body: JSON.stringify({
          p_game_id: gameId,
          p_match_key: matchKey || gameId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
          p_credits: credits,
          p_room_code: roomCode || null,
          p_summary: summary || {},
        }),
      });
      return { awarded: Number(data) || 0, signedIn: true };
    } catch (err) {
      console.warn('[NostalogicBridge] reward claim skipped:', err.message);
      return { awarded: 0, signedIn: true, error: err.message };
    }
  }

  async function createRoom(gameId, maxPlayers) {
    const session = getSession();
    const code = generateCode();
    if (!session || !session.user) {
      return { code, game_id: gameId, status: 'lobby', localOnly: true };
    }
    try {
      const rows = await rest('rooms', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          code,
          game_id: gameId,
          host_id: session.user.id,
          max_players: maxPlayers || 10,
          status: 'lobby',
        }),
      });
      return (Array.isArray(rows) && rows[0]) || { code, game_id: gameId, status: 'lobby' };
    } catch {
      return { code, game_id: gameId, status: 'lobby', localOnly: true };
    }
  }

  async function joinRoom(code, displayName) {
    const normalized = String(code || '').trim().toUpperCase();
    if (normalized.length !== 6) throw new Error('Enter a 6-character room code.');
    const session = getSession();
    try {
      const rooms = await rest('rooms?code=eq.' + encodeURIComponent(normalized) + '&select=*');
      if (!rooms || !rooms.length) {
        return { code: normalized, status: 'lobby', localOnly: true };
      }
      const room = rooms[0];
      await rest('room_players', {
        method: 'POST',
        body: JSON.stringify({
          room_id: room.id,
          player_id: session && session.user ? session.user.id : null,
          display_name: displayName || (session && session.user && session.user.email) || 'Guest Player',
          slot: Math.floor(Math.random() * 90) + 2,
          ready: true,
        }),
      }).catch(() => {});
      return room;
    } catch {
      return { code: normalized, status: 'lobby', localOnly: true };
    }
  }

  async function getBalance(gameId) {
    const session = getSession();
    if (!session || !session.access_token || !session.user) return null;
    try {
      const uid = session.user.id;
      const query = uid
        ? 'player_wallet_balances?player_id=eq.' + encodeURIComponent(uid) + '&select=purchased_credits,won_credits,bonus_credits,total_credits&limit=1'
        : 'player_wallet_balances?select=purchased_credits,won_credits,bonus_credits,total_credits&limit=1';
      const rows = await rest(query);
      if (Array.isArray(rows) && rows.length > 0) return rows[0];
      return { purchased_credits: 0, won_credits: 0, bonus_credits: 0, total_credits: 0 };
    } catch {
      return null;
    }
  }

  const STREET_RANK_ORDER = { S: 6, A: 5, B: 4, C: 3, D: 2, E: 1, ROOKIE: 0 };

  function pickBestStreetRank(existingRank, incomingRank) {
    const a = String(existingRank || '').trim().toUpperCase();
    const b = String(incomingRank || '').trim().toUpperCase();
    const sa = Object.prototype.hasOwnProperty.call(STREET_RANK_ORDER, a) ? STREET_RANK_ORDER[a] : -1;
    const sb = Object.prototype.hasOwnProperty.call(STREET_RANK_ORDER, b) ? STREET_RANK_ORDER[b] : -1;
    if (sa < 0 && sb < 0) return 'ROOKIE';
    return sa >= sb ? a : b;
  }

  async function submitLeaderboardScore(gameId, payload) {
    const session = getSession();
    if (!session || !session.user) {
      return { submitted: false, signedIn: false };
    }
    const opts = payload && typeof payload === 'object' ? payload : {};
    const displayName =
      opts.display_name ||
      opts.playerName ||
      (session.user.user_metadata && session.user.user_metadata.full_name) ||
      session.user.email ||
      'Player';
    const uid = session.user.id;
    try {
      let existing = null;
      try {
        const cur = await rest(
          'goli_leaderboard?player_id=eq.' +
            encodeURIComponent(uid) +
            '&select=top_arcade_score,best_street_rank,arcade_clears,matches_won&limit=1',
        );
        if (Array.isArray(cur) && cur.length > 0) existing = cur[0];
      } catch {
        // Proceed with incoming values if pre-read fails.
      }

      const incomingScore = Math.max(
        0,
        Math.floor(Number(opts.top_arcade_score != null ? opts.top_arcade_score : opts.score) || 0),
      );
      const topArcadeScore = Math.max(existing ? Number(existing.top_arcade_score) || 0 : 0, incomingScore);
      const incomingRank = String(
        opts.best_street_rank ||
          opts.street_rank ||
          opts.rank ||
          '',
      )
        .trim()
        .slice(0, 32);
      const bestStreetRank = pickBestStreetRank(existing && existing.best_street_rank, incomingRank);
      const arcadeClears =
        opts.arcade_clears != null
          ? Math.max(existing ? Number(existing.arcade_clears) || 0 : 0, Math.max(0, Math.floor(Number(opts.arcade_clears) || 0)))
          : (existing ? Number(existing.arcade_clears) || 0 : 0) + (opts.arcade_clear ? 1 : 0);
      const matchesWon =
        opts.matches_won != null
          ? Math.max(existing ? Number(existing.matches_won) || 0 : 0, Math.max(0, Math.floor(Number(opts.matches_won) || 0)))
          : (existing ? Number(existing.matches_won) || 0 : 0) + (opts.won ? 1 : 0);

      const rows = await rest('goli_leaderboard?on_conflict=player_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,on_conflict=player_id,return=representation' },
        body: JSON.stringify({
          player_id: uid,
          display_name: String(displayName).slice(0, 64),
          top_arcade_score: topArcadeScore,
          best_street_rank: bestStreetRank,
          arcade_clears: arcadeClears,
          matches_won: matchesWon,
          updated_at: new Date().toISOString(),
        }),
      });
      return {
        submitted: true,
        signedIn: true,
        entry: Array.isArray(rows) ? rows[0] || null : rows,
      };
    } catch (err) {
      return { submitted: false, signedIn: true, error: err && err.message ? err.message : 'Leaderboard unavailable' };
    }
  }

  async function getLeaderboard(gameId, limit, options) {
    const max = Math.max(1, Math.min(Math.floor(Number(limit) || 10), 100));
    try {
      const rows = await rest(
        'goli_leaderboard?select=player_id,display_name,top_arcade_score,best_street_rank,arcade_clears,matches_won,updated_at&order=top_arcade_score.desc,updated_at.asc&limit=' +
          max,
      );
      return Array.isArray(rows) ? rows : [];
    } catch (err) {
      if (options && options.throwOnError) throw err;
      return [];
    }
  }

  async function saveTournamentFighter(payload) {
    const session = getSession();
    if (!session || !session.user) {
      return { saved: false, signedIn: false };
    }
    const opts = payload && typeof payload === 'object' ? payload : {};
    const fighterName = String(opts.fighter_name || opts.fighterName || '').trim().slice(0, 48);
    if (!fighterName) {
      return { saved: false, signedIn: true, error: 'fighter_name is required' };
    }
    const rawSlug = String(opts.slug || fighterName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    if (rawSlug.length < 2) {
      return { saved: false, signedIn: true, error: 'slug must be at least 2 characters' };
    }

    const record = {
      player_id: session.user.id,
      tickify_ref: opts.tickify_ref != null ? String(opts.tickify_ref).trim().slice(0, 128) || null : null,
      discord_handle: opts.discord_handle != null ? String(opts.discord_handle).trim().slice(0, 64) || null : null,
      slug: rawSlug,
      fighter_name: fighterName,
      bangla_name: opts.bangla_name != null ? String(opts.bangla_name).trim().slice(0, 64) || null : null,
      body_type: String(opts.body_type || 'balanced').trim().slice(0, 32) || 'balanced',
      weight_class: String(opts.weight_class || 'middleweight').trim().slice(0, 32) || 'middleweight',
      weapon: String(opts.weapon || 'fists').trim().slice(0, 32) || 'fists',
      skin_color: String(opts.skin_color || '#d49a6a').trim().slice(0, 32) || '#d49a6a',
      top_color: String(opts.top_color || '#e63946').trim().slice(0, 32) || '#e63946',
      bottom_color: String(opts.bottom_color || '#1d3557').trim().slice(0, 32) || '#1d3557',
      accent_color: String(opts.accent_color || '#f4a261').trim().slice(0, 32) || '#f4a261',
      proj_color: String(opts.proj_color || '#ffb703').trim().slice(0, 32) || '#ffb703',
      special_name: String(opts.special_name || 'Dhaka Strike').trim().slice(0, 48) || 'Dhaka Strike',
      ulti_name: String(opts.ulti_name || 'Bengal Fury').trim().slice(0, 48) || 'Bengal Fury',
      intro_quote: opts.intro_quote != null ? String(opts.intro_quote).trim().slice(0, 160) || null : null,
      locked_at: opts.locked_at || null,
    };

    try {
      const rows = await rest('tournament_fighters?on_conflict=player_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,on_conflict=player_id,return=representation' },
        body: JSON.stringify(record),
      });
      return {
        saved: true,
        signedIn: true,
        fighter: Array.isArray(rows) ? rows[0] || null : rows,
      };
    } catch (err) {
      return {
        saved: false,
        signedIn: true,
        error: err && err.message ? err.message : 'Failed to save tournament fighter',
      };
    }
  }

  async function getTournamentFighterBySlug(slug) {
    const cleanSlug = String(slug || '').trim().toLowerCase();
    if (!cleanSlug) return null;
    try {
      const rows = await rest('tournament_fighters?slug=eq.' + encodeURIComponent(cleanSlug) + '&select=*&limit=1');
      return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    } catch {
      return null;
    }
  }

  async function listTournamentFighters(limit, includePending) {
    const max = Math.max(1, Math.min(Math.floor(Number(limit) || 50), 200));
    const filter = includePending ? '' : '&status=eq.approved';
    try {
      const rows = await rest('tournament_fighters?select=*' + filter + '&order=created_at.desc&limit=' + max);
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }

  async function claimValidatedReward(gameId, payload) {
    const session = getSession();
    if (!session) return { awarded: 0, signedIn: false };
    const opts =
      typeof payload === 'number'
        ? { credits: payload }
        : payload && typeof payload === 'object'
          ? payload
          : {};
    const targetGameId = gameId || 'goli-fighter';
    const matchKey =
      opts.match_key ||
      opts.matchKey ||
      targetGameId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const mode = String(opts.mode || 'arcade').trim().toLowerCase();
    const streetRank = opts.street_rank || opts.streetRank || opts.rank || null;
    const roomCode = opts.room_code || opts.roomCode || null;
    const arcadeClear = Boolean(opts.arcade_clear != null ? opts.arcade_clear : opts.arcadeClear);
    const edgePayload = {
      gameId: targetGameId,
      match_key: matchKey,
      mode,
      stage: opts.stage != null ? Math.floor(Number(opts.stage)) : 1,
      score: Math.max(0, Math.floor(Number(opts.score) || 0)),
      won: Boolean(opts.won),
      credits: Math.max(0, Math.floor(Number(opts.credits) || 0)),
      street_rank: streetRank,
      room_code: roomCode,
      arcade_clear: arcadeClear,
    };
    if (opts.duration_ms != null || opts.durationMs != null) {
      edgePayload.duration_ms = Math.max(0, Math.floor(Number(opts.duration_ms != null ? opts.duration_ms : opts.durationMs) || 0));
    }

    try {
      const res = await fetch(SUPABASE_URL + '/functions/v1/goli-fighter-reward', {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + session.access_token,
        },
        body: JSON.stringify(edgePayload),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        return Object.assign(
          {
            awarded: Number(data && (data.awarded != null ? data.awarded : data.credits)) || 0,
            signedIn: true,
            source: 'edge',
          },
          data && typeof data === 'object' ? data : {},
        );
      }

      if (res.status !== 404 && res.status < 500) {
        const errText = await res.text().catch(() => res.statusText);
        return { awarded: 0, signedIn: true, source: 'edge', error: errText || 'Reward rejected' };
      }
    } catch {
      // Edge Function unreachable or not deployed — fall back to RPC below.
    }

    return claimReward(
      targetGameId,
      edgePayload.credits,
      matchKey,
      roomCode,
      opts.summary || edgePayload,
    );
  }

  function emitHostEvent(type, payload) {
    try {
      if (!global.parent || global.parent === global || typeof global.parent.postMessage !== 'function') {
        return false;
      }
      const extra = payload && typeof payload === 'object' ? payload : {};
      const message = Object.assign({}, extra, {
        source: 'nostalogic-game',
        type: String(type || ''),
      });
      global.parent.postMessage(message, '*');
      return true;
    } catch {
      return false;
    }
  }

  global.NostalogicBridge = {
    getSession,
    generateCode,
    getBalance,
    claimReward,
    claimValidatedReward,
    submitLeaderboardScore,
    getLeaderboard,
    saveTournamentFighter,
    getTournamentFighterBySlug,
    listTournamentFighters,
    emitHostEvent,
    createRoom,
    joinRoom,
  };
})(window);
