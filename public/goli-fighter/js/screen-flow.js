/********************************************************************
 * Goli Fighter — ScreenFlow (Pure DOM-Free UI State Machine)
 * Zero DOM / Zero window. Owns screen navigation, mode selection,
 * fighter/arena select step, move-list return stack, and focus mode.
 ********************************************************************/

import { GAME_MODES } from './match-session.js';

export const SCREENS = Object.freeze(['title', 'mode', 'select', 'fight', 'moves']);

export const FOCUS_STATES = Object.freeze(
    new Set(['VS_INTRO', 'INTRO', 'FIGHT', 'ULTI_FREEZE', 'ROUND_OVER'])
);

export const MODE_BUTTON_LABELS = Object.freeze({
    ARCADE: 'MODE: ARCADE CAMPAIGN (8-STAGE)',
    TOURNAMENT: 'MODE: TOURNAMENT (8-STAGE, NO CONT)',
    '1P': 'MODE: 1P VS CPU (QUICK MATCH)',
    '2P': 'MODE: 2P LOCAL VERSUS',
    BONUS: 'MODE: WRECK BANGLA TESLA!',
    TRAINING: 'MODE: TRAINING DOJO'
});

export function createScreenFlow({
    session,
    onScreenChange,
    onSelectStepChange,
    onModeChange,
    onFocusChange,
    onSfx
} = {}) {
    let currentScreen = 'title';
    let movesReturnScreen = 'title';
    let selectStep = 'fighters';
    let focusActive = false;

    function computeFocus() {
        return currentScreen === 'fight' && FOCUS_STATES.has(session.matchState);
    }

    function updateFocus() {
        const next = computeFocus();
        if (next !== focusActive) {
            focusActive = next;
            if (typeof onFocusChange === 'function') onFocusChange(focusActive);
        }
    }

    function goTo(name) {
        if (!SCREENS.includes(name)) return currentScreen;
        if (name === 'moves' && currentScreen !== 'moves') {
            movesReturnScreen = currentScreen;
        }
        currentScreen = name;
        if (name === 'select') {
            selectStep = 'fighters';
            if (typeof onSelectStepChange === 'function') onSelectStepChange(selectStep);
        }
        updateFocus();
        if (typeof onScreenChange === 'function') onScreenChange(currentScreen);
        return currentScreen;
    }

    function selectMode(targetMode) {
        if (!GAME_MODES.includes(targetMode)) return session.gameMode;
        session.setGameMode(targetMode);
        session.showHitboxes = session.gameMode === 'TRAINING';
        session.currentSelectSlot = 'P1';
        if (typeof onSfx === 'function') onSfx('bell');
        if (typeof onModeChange === 'function') onModeChange(session.gameMode);
        return session.gameMode;
    }

    function cycleMode() {
        session.cycleGameMode();
        session.showHitboxes = session.gameMode === 'TRAINING';
        if (typeof onSfx === 'function') onSfx('bell');
        if (typeof onModeChange === 'function') onModeChange(session.gameMode);
        return session.gameMode;
    }

    function setSelectStep(step) {
        selectStep = step === 'stage' ? 'stage' : 'fighters';
        if (typeof onSelectStepChange === 'function') onSelectStepChange(selectStep);
        return selectStep;
    }

    function toggleSelectStep() {
        const next = selectStep === 'fighters' ? 'stage' : 'fighters';
        setSelectStep(next);
        if (typeof onSfx === 'function') onSfx('block');
        return next;
    }

    function openMoves() {
        return goTo('moves');
    }

    function closeMoves() {
        return goTo(movesReturnScreen === 'moves' ? 'title' : movesReturnScreen);
    }

    function toggleMoves() {
        if (currentScreen === 'moves') return closeMoves();
        if (currentScreen === 'fight' || currentScreen === 'title') return openMoves();
        return currentScreen;
    }

    function startFight() {
        session.arcadeStageNum = 1;
        session.startMatch();
        return goTo('fight');
    }

    function startBonus() {
        session.startBonusTeslaStage();
        return goTo('fight');
    }

    function rematch() {
        if (session.matchState === 'CONTINUE') {
            session.triggerContinue();
        } else if (session.isBonusStage) {
            session.startBonusTeslaStage();
        } else {
            session.arcadeStageNum = 1;
            session.startMatch();
        }
        return goTo('fight');
    }

    function openSelect() {
        session.setMatchState('SELECT');
        return goTo('select');
    }

    function goHome() {
        return goTo('title');
    }

    function syncFromMatchState() {
        if (currentScreen === 'fight' && session.matchState === 'SELECT') {
            goTo('select');
            return;
        }
        updateFocus();
    }

    function getState() {
        return {
            currentScreen,
            movesReturnScreen,
            selectStep,
            gameMode: session.gameMode,
            focusActive
        };
    }

    return {
        getState,
        goTo,
        selectMode,
        cycleMode,
        setSelectStep,
        toggleSelectStep,
        openMoves,
        closeMoves,
        toggleMoves,
        startFight,
        startBonus,
        rematch,
        openSelect,
        goHome,
        syncFromMatchState
    };
}
