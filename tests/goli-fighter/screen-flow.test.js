import { describe, it, expect, vi } from 'vitest';
import { createMatchSession, GAME_MODES } from '../../public/goli-fighter/js/match-session.js';
import { createScreenFlow, FOCUS_STATES } from '../../public/goli-fighter/js/screen-flow.js';

function makeFlow(overrides = {}) {
    const session = createMatchSession({ seed: 1337 });
    const callbacks = {
        onScreenChange: vi.fn(),
        onSelectStepChange: vi.fn(),
        onModeChange: vi.fn(),
        onFocusChange: vi.fn(),
        onSfx: vi.fn(),
        ...overrides
    };
    const flow = createScreenFlow({ session, ...callbacks });
    return { session, flow, ...callbacks };
}

describe('ScreenFlow (pure Node UI state machine)', () => {
    it('1. starts on title screen with fighters step and focus inactive', () => {
        const { flow } = makeFlow();
        expect(flow.getState()).toEqual({
            currentScreen: 'title',
            movesReturnScreen: 'title',
            selectStep: 'fighters',
            gameMode: 'ARCADE',
            focusActive: false
        });
    });

    it('2. selectMode switches directly in 1 step with single bell SFX and TRAINING hitbox toggle', () => {
        const { session, flow, onSfx, onModeChange } = makeFlow();
        session.currentSelectSlot = 'P2';

        flow.selectMode('TRAINING');
        expect(session.gameMode).toBe('TRAINING');
        expect(session.showHitboxes).toBe(true);
        expect(session.currentSelectSlot).toBe('P1');
        expect(onSfx).toHaveBeenCalledTimes(1);
        expect(onSfx).toHaveBeenCalledWith('bell');
        expect(onModeChange).toHaveBeenCalledWith('TRAINING');

        flow.selectMode('1P');
        expect(session.gameMode).toBe('1P');
        expect(session.showHitboxes).toBe(false);
        expect(onSfx).toHaveBeenCalledTimes(2);
    });

    it('3. cycleMode advances cleanly across all GAME_MODES', () => {
        const { session, flow } = makeFlow();
        const seen = [session.gameMode];
        for (let i = 1; i < GAME_MODES.length; i++) {
            seen.push(flow.cycleMode());
        }
        expect(seen).toEqual(GAME_MODES);
        expect(flow.cycleMode()).toBe(GAME_MODES[0]);
    });

    it('4. toggles selectStep fighters <-> stage and resets to fighters on entering select', () => {
        const { flow, onSelectStepChange, onSfx } = makeFlow();
        flow.goTo('mode');
        flow.goTo('select');
        expect(flow.getState().selectStep).toBe('fighters');

        flow.toggleSelectStep();
        expect(flow.getState().selectStep).toBe('stage');
        expect(onSfx).toHaveBeenCalledWith('block');

        flow.toggleSelectStep();
        expect(flow.getState().selectStep).toBe('fighters');

        flow.setSelectStep('stage');
        flow.goTo('select');
        expect(flow.getState().selectStep).toBe('fighters');
        expect(onSelectStepChange).toHaveBeenLastCalledWith('fighters');
    });

    it('5. openMoves/closeMoves/toggleMoves preserves caller return screen (title vs fight)', () => {
        const { flow } = makeFlow();

        flow.openMoves();
        expect(flow.getState().currentScreen).toBe('moves');
        expect(flow.getState().movesReturnScreen).toBe('title');
        flow.closeMoves();
        expect(flow.getState().currentScreen).toBe('title');

        flow.goTo('fight');
        flow.toggleMoves();
        expect(flow.getState().currentScreen).toBe('moves');
        expect(flow.getState().movesReturnScreen).toBe('fight');
        flow.toggleMoves();
        expect(flow.getState().currentScreen).toBe('fight');
    });

    it('6. startFight, startBonus, and rematch drive MatchSession and enter fight screen', () => {
        const { session, flow } = makeFlow();
        flow.selectMode('1P');
        flow.startFight();
        expect(flow.getState().currentScreen).toBe('fight');
        expect(session.matchState).toBe('VS_INTRO');

        flow.startBonus();
        expect(flow.getState().currentScreen).toBe('fight');
        expect(session.isBonusStage).toBe(true);

        flow.rematch();
        expect(flow.getState().currentScreen).toBe('fight');
        expect(session.isBonusStage).toBe(true);

        session.isBonusStage = false;
        session.matchState = 'CONTINUE';
        const contSpy = vi.spyOn(session, 'triggerContinue');
        flow.rematch();
        expect(contSpy).toHaveBeenCalledTimes(1);
        expect(flow.getState().currentScreen).toBe('fight');
    });

    it('7. syncFromMatchState derives focusActive strictly and returns to select on SELECT', () => {
        const { session, flow, onFocusChange } = makeFlow();
        flow.goTo('fight');

        for (const st of FOCUS_STATES) {
            session.matchState = st;
            flow.syncFromMatchState();
            expect(flow.getState().focusActive).toBe(true);
        }

        for (const st of ['MATCH_OVER', 'CONTINUE', 'ARCADE_ENDING']) {
            session.matchState = st;
            flow.syncFromMatchState();
            expect(flow.getState().focusActive).toBe(false);
        }

        session.matchState = 'SELECT';
        flow.syncFromMatchState();
        expect(flow.getState().currentScreen).toBe('select');
        expect(flow.getState().focusActive).toBe(false);
        expect(onFocusChange).toHaveBeenCalledWith(true);
        expect(onFocusChange).toHaveBeenLastCalledWith(false);
    });
});
