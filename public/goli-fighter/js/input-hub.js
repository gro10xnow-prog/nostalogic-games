/********************************************************************
 * Goli Fighter — Unified Input Hub (Pure ESM, Zero DOM)
 * Merges Keyboard + Wireless Phone Controllers + USB/BT Gamepad API
 * per slot (P1/P2) with a 500ms dead-man switch for Dhaka 4G resilience.
 ********************************************************************/

export const DIR_LEFT = 1;
export const DIR_RIGHT = 2;
export const DIR_UP = 4;
export const DIR_DOWN = 8;

export const DEADMAN_MS = 500;
export const RECONNECT_WARN_MS = 1500;
export const GAMEPAD_DEADZONE = 0.35;

export function inputToMask(inp) {
    if (!inp) return 0;
    let mask = 0;
    if (inp.left) mask |= DIR_LEFT;
    if (inp.right) mask |= DIR_RIGHT;
    if (inp.up) mask |= DIR_UP;
    if (inp.down) mask |= DIR_DOWN;
    return mask;
}

export function maskToInput(mask) {
    return {
        left: !!(mask & DIR_LEFT),
        right: !!(mask & DIR_RIGHT),
        up: !!(mask & DIR_UP),
        down: !!(mask & DIR_DOWN)
    };
}

function makeSlotState() {
    return {
        keyboardMask: 0,
        phoneMask: 0,
        gamepadMask: 0,
        lastPhonePacketAt: 0,
        phoneConnected: false
    };
}

export function createInputHub({ nowFn = () => Date.now() } = {}) {
    const slots = {
        1: makeSlotState(),
        2: makeSlotState()
    };
    const prevPadButtons = new Map();
    const prevPadMenuMask = new Map();

    function getSlot(slotNum) {
        return slotNum === 2 ? slots[2] : slots[1];
    }

    function setKeyboardDir(slotNum, input) {
        getSlot(slotNum).keyboardMask = inputToMask(input);
    }

    function setPhoneDir(slotNum, mask, nowMs = nowFn()) {
        const s = getSlot(slotNum);
        s.phoneMask = (Number(mask) || 0) & 0x0F;
        s.lastPhonePacketAt = nowMs;
        s.phoneConnected = true;
    }

    function markPhoneSeen(slotNum, nowMs = nowFn()) {
        const s = getSlot(slotNum);
        s.lastPhonePacketAt = nowMs;
        s.phoneConnected = true;
    }

    function clearPhone(slotNum) {
        const s = getSlot(slotNum);
        s.phoneMask = 0;
        s.phoneConnected = false;
        s.lastPhonePacketAt = 0;
    }

    function getPhoneState(slotNum, nowMs = nowFn()) {
        const s = getSlot(slotNum);
        if (!s.phoneConnected) return 'disconnected';
        if (nowMs - s.lastPhonePacketAt > RECONNECT_WARN_MS) return 'reconnecting';
        return 'connected';
    }

    function getSlotInput(slotNum, nowMs = nowFn()) {
        const s = getSlot(slotNum);
        if (s.phoneMask !== 0 && (nowMs - s.lastPhonePacketAt) > DEADMAN_MS) {
            s.phoneMask = 0;
        }
        return maskToInput(s.keyboardMask | s.phoneMask | s.gamepadMask);
    }

    function pollGamepads(gamepads, hooks = {}) {
        const list = Array.isArray(gamepads)
            ? gamepads
            : (gamepads ? Array.from(gamepads) : []);
        const connected = list.filter((gp) => gp && gp.connected !== false).slice(0, 2);
        const onAction = typeof hooks.onAction === 'function' ? hooks.onAction : () => {};
        const onMenuNav = typeof hooks.onMenuNav === 'function' ? hooks.onMenuNav : () => {};
        const isFightActive = typeof hooks.isFightActive === 'function' ? !!hooks.isFightActive() : true;
        const getFacing = typeof hooks.getFacing === 'function' ? hooks.getFacing : () => 1;

        slots[1].gamepadMask = 0;
        slots[2].gamepadMask = 0;

        for (let idx = 0; idx < connected.length; idx++) {
            const gp = connected[idx];
            const slotNum = idx + 1;
            const axes = gp.axes || [];
            const buttons = gp.buttons || [];
            const axX = Number(axes[0]) || 0;
            const axY = Number(axes[1]) || 0;

            const isPressed = (bi) => !!(buttons[bi] && (buttons[bi].pressed || buttons[bi].value > 0.5));

            let mask = 0;
            if (axX < -GAMEPAD_DEADZONE || isPressed(14)) mask |= DIR_LEFT;
            if (axX > GAMEPAD_DEADZONE || isPressed(15)) mask |= DIR_RIGHT;
            if (axY < -GAMEPAD_DEADZONE || isPressed(12)) mask |= DIR_UP;
            if (axY > GAMEPAD_DEADZONE || isPressed(13)) mask |= DIR_DOWN;

            slots[slotNum].gamepadMask = mask;

            const padKey = gp.index != null ? gp.index : idx;
            const prev = prevPadButtons.get(padKey) || {};
            const next = {};
            const rising = (bi) => {
                const p = isPressed(bi);
                next[bi] = p;
                return p && !prev[bi];
            };

            if (isFightActive) {
                if (rising(0)) onAction(slotNum, 'punch');
                if (rising(1)) onAction(slotNum, 'kick');
                if (rising(2)) {
                    const facing = getFacing(slotNum) || 1;
                    const holdingFwd = (facing === 1 && !!(mask & DIR_RIGHT)) || (facing === -1 && !!(mask & DIR_LEFT));
                    if (holdingFwd) onAction(slotNum, 'dir_special_fwd');
                    else if (mask & DIR_DOWN) onAction(slotNum, 'dir_special_down');
                    else onAction(slotNum, 'special');
                }
                if (rising(3)) onAction(slotNum, 'ulti');
                if (rising(4)) onAction(slotNum, 'parry');
                if (rising(5)) onAction(slotNum, 'grab');
                if (rising(9)) onMenuNav('confirm', slotNum);
                prevPadMenuMask.set(padKey, 0);
            } else {
                const prevM = prevPadMenuMask.get(padKey) || 0;
                if ((mask & DIR_LEFT) && !(prevM & DIR_LEFT)) onMenuNav('left', slotNum);
                if ((mask & DIR_RIGHT) && !(prevM & DIR_RIGHT)) onMenuNav('right', slotNum);
                if ((mask & DIR_UP) && !(prevM & DIR_UP)) onMenuNav('up', slotNum);
                if ((mask & DIR_DOWN) && !(prevM & DIR_DOWN)) onMenuNav('down', slotNum);
                prevPadMenuMask.set(padKey, mask);
                if (rising(0) || rising(9)) onMenuNav('confirm', slotNum);
                if (rising(1) || rising(8)) onMenuNav('back', slotNum);
            }

            // Always store button state for all tracked indices
            [0, 1, 2, 3, 4, 5, 8, 9].forEach((bi) => {
                if (!(bi in next)) next[bi] = isPressed(bi);
            });
            prevPadButtons.set(padKey, next);
        }

        return connected.length;
    }

    return {
        setKeyboardDir,
        setPhoneDir,
        markPhoneSeen,
        clearPhone,
        getPhoneState,
        getSlotInput,
        pollGamepads
    };
}
