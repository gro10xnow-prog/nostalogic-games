/********************************************************************
 * Goli Fighter — Zero-Dependency Supabase Realtime Broadcast Client
 * Speaks Phoenix v1 JSON protocol over WebSocket (vsn=1.0.0) with
 * 25s heartbeat and jittered exponential auto-reconnect.
 ********************************************************************/

export const SUPABASE_REALTIME_URL = 'wss://efknihcqfzcbgpksapyq.supabase.co/realtime/v1/websocket';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_3awYUXlIB_-MafwIWid0lQ_IPUunGU-';

const WS_OPEN = 1;

export function createRealtimeChannel({
    topic,
    url = SUPABASE_REALTIME_URL,
    apiKey = SUPABASE_PUBLISHABLE_KEY,
    WebSocketImpl = (typeof WebSocket !== 'undefined' ? WebSocket : null),
    onEvent = () => {},
    onStatus = () => {},
    heartbeatMs = 25000,
    setTimeoutFn = setTimeout,
    clearTimeoutFn = clearTimeout,
    setIntervalFn = setInterval,
    clearIntervalFn = clearInterval
} = {}) {
    if (!topic) throw new Error('createRealtimeChannel requires a topic');

    let ws = null;
    let status = 'idle'; // idle | connecting | joined | reconnecting | closed | unavailable
    let closedByUser = false;
    let refCounter = 1;
    let joinRef = null;
    let heartbeatTimer = null;
    let reconnectTimer = null;
    let retryAttempt = 0;

    function nextRef() {
        const r = String(refCounter++);
        return r;
    }

    function setStatus(next) {
        if (status === next) return;
        status = next;
        try { onStatus(next); } catch {}
    }

    function clearTimers() {
        if (heartbeatTimer !== null) {
            clearIntervalFn(heartbeatTimer);
            heartbeatTimer = null;
        }
        if (reconnectTimer !== null) {
            clearTimeoutFn(reconnectTimer);
            reconnectTimer = null;
        }
    }

    function sendRaw(obj) {
        if (!ws || ws.readyState !== WS_OPEN) return false;
        try {
            ws.send(JSON.stringify(obj));
            return true;
        } catch {
            return false;
        }
    }

    function startHeartbeat() {
        if (heartbeatTimer !== null) clearIntervalFn(heartbeatTimer);
        heartbeatTimer = setIntervalFn(() => {
            if (ws && ws.readyState === WS_OPEN) {
                sendRaw({
                    topic: 'phoenix',
                    event: 'heartbeat',
                    payload: {},
                    ref: nextRef()
                });
            }
        }, heartbeatMs);
    }

    function scheduleReconnect() {
        if (closedByUser || reconnectTimer !== null) return;
        const base = Math.min(3000, 400 * Math.pow(2, retryAttempt));
        retryAttempt = Math.min(retryAttempt + 1, 5);
        const jitter = Math.floor(Math.random() * 180);
        setStatus('reconnecting');
        reconnectTimer = setTimeoutFn(() => {
            reconnectTimer = null;
            if (!closedByUser) openSocket();
        }, base + jitter);
    }

    function openSocket() {
        if (closedByUser) return;
        if (!WebSocketImpl) {
            setStatus('unavailable');
            return;
        }
        const sep = url.includes('?') ? '&' : '?';
        const fullUrl = `${url}${sep}apikey=${encodeURIComponent(apiKey)}&vsn=1.0.0`;
        setStatus(retryAttempt > 0 ? 'reconnecting' : 'connecting');

        try {
            ws = new WebSocketImpl(fullUrl);
        } catch {
            scheduleReconnect();
            return;
        }

        ws.onopen = () => {
            if (closedByUser) {
                try { ws.close(); } catch {}
                return;
            }
            joinRef = nextRef();
            sendRaw({
                topic,
                event: 'phx_join',
                payload: {
                    config: {
                        broadcast: { self: false, ack: false }
                    }
                },
                ref: joinRef
            });
        };

        ws.onmessage = (evt) => {
            let msg = null;
            try {
                msg = typeof evt.data === 'string' ? JSON.parse(evt.data) : evt.data;
            } catch {
                return;
            }
            if (!msg || typeof msg !== 'object') return;

            if (msg.event === 'phx_reply' && msg.ref === joinRef && msg.topic === topic) {
                if (msg.payload && msg.payload.status === 'ok') {
                    retryAttempt = 0;
                    setStatus('joined');
                    startHeartbeat();
                } else {
                    scheduleReconnect();
                }
                return;
            }

            if (msg.event === 'broadcast' && msg.topic === topic && msg.payload) {
                const evName = msg.payload.event;
                const evData = msg.payload.payload;
                if (evName) {
                    try { onEvent(evName, evData); } catch {}
                }
            }
        };

        ws.onerror = () => {
            // onclose handles reconnect cleanly
        };

        ws.onclose = () => {
            if (heartbeatTimer !== null) {
                clearIntervalFn(heartbeatTimer);
                heartbeatTimer = null;
            }
            ws = null;
            if (!closedByUser) {
                scheduleReconnect();
            } else {
                setStatus('closed');
            }
        };
    }

    function connect() {
        closedByUser = false;
        if (ws && (ws.readyState === WS_OPEN || ws.readyState === 0)) return;
        openSocket();
    }

    function sendBroadcast(eventName, payload = {}) {
        if (status !== 'joined') return false;
        return sendRaw({
            topic,
            event: 'broadcast',
            payload: {
                type: 'broadcast',
                event: eventName,
                payload
            },
            ref: null
        });
    }

    function close() {
        closedByUser = true;
        clearTimers();
        const active = ws;
        ws = null;
        if (active) {
            try { active.close(); } catch {}
        }
        setStatus('closed');
    }

    return {
        connect,
        sendBroadcast,
        getStatus: () => status,
        getTopic: () => topic,
        close
    };
}
