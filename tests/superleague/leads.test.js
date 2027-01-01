import { describe, it, expect } from 'vitest';
import { PENDING_LEADS_KEY, submitLeagueLead } from '../../public/superleague/js/leads.js';

function createMemStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v))
    };
}

describe('Super League honest league inquiry submission', () => {
    it('reports transmitted only when server returns res.ok', async () => {
        const storage = createMemStorage();
        const res = await submitLeagueLead(
            { name: 'Arif', phone: '+8801700000000', org: 'NSU', expectedPlayers: '50 - 200' },
            { fetchFn: async () => ({ ok: true, status: 200 }), storage }
        );
        expect(res.status).toBe('transmitted');
        expect(res.refCode).toMatch(/^REF-SL-/);
        expect(storage.getItem(PENDING_LEADS_KEY)).toBeNull();
    });

    it('falls back honestly to saved_offline on HTTP 500 or network error', async () => {
        const storage = createMemStorage();
        const r500 = await submitLeagueLead(
            { name: 'Arif', phone: '+8801700000000' },
            { fetchFn: async () => ({ ok: false, status: 500 }), storage }
        );
        expect(r500.status).toBe('saved_offline');
        const saved1 = JSON.parse(storage.getItem(PENDING_LEADS_KEY));
        expect(saved1.length).toBe(1);

        const rNet = await submitLeagueLead(
            { name: 'Sara', phone: '+8801800000000' },
            { fetchFn: async () => { throw new TypeError('Failed to fetch'); }, storage }
        );
        expect(rNet.status).toBe('saved_offline');
        expect(JSON.parse(storage.getItem(PENDING_LEADS_KEY)).length).toBe(2);
    });

    it('validates required name and phone before calling fetch', async () => {
        let called = false;
        await expect(
            submitLeagueLead({ name: '', phone: '' }, { fetchFn: async () => { called = true; return { ok: true }; } })
        ).rejects.toThrow(/name and WhatsApp/i);
        expect(called).toBe(false);
    });
});
