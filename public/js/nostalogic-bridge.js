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

  global.NostalogicBridge = {
    getSession,
    generateCode,
    claimReward,
    createRoom,
    joinRoom,
  };
})(window);
