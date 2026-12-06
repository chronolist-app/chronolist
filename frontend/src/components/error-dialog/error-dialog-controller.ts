import type { ErrorDialogOptions, ErrorDialogSnapshot } from './types.ts';

const FAILURE_MESSAGE = '復旧できませんでした。もう一度お試しください。';

/** 最初の重大エラーを保持し、復旧操作を排他的に実行する状態管理を生成する。 */
export function createErrorDialogController(effects: {
    reload: () => void;
    navigate: (to: string) => void;
}) {
    let snapshot: ErrorDialogSnapshot = null;
    const listeners = new Set<() => void>();

    const notify = () => { listeners.forEach(listener => listener()); };

    return {
        getSnapshot: () => snapshot,
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        showError: (options: ErrorDialogOptions) => {
            if (snapshot !== null) return;
            const actions = options.actions?.length
                ? [...options.actions]
                : [{ id: 'reload', label: '再読み込み', type: 'reload' as const }];
            snapshot = { error: options, actions, activeActionId: null, failureMessage: null };
            notify();
        },
        execute: async (actionId: string): Promise<void> => {
            if (snapshot === null || snapshot.activeActionId !== null) return;
            const action = snapshot.actions.find(candidate => candidate.id === actionId);
            if (!action) return;
            const current = snapshot;
            snapshot = { ...current, activeActionId: actionId, failureMessage: null };
            notify();
            try {
                if (action.type === 'reload') {
                    effects.reload();
                    return;
                }
                if (action.type === 'navigate') {
                    effects.navigate(action.to);
                    return;
                }
                const result: unknown = await action.run();
                if (result !== null && typeof result === 'object' && 'success' in result) {
                    if (result.success === true) {
                        snapshot = null;
                        notify();
                        return;
                    }
                    if (result.success === false && 'message' in result && typeof result.message === 'string' && result.message.trim()) {
                        snapshot = { ...current, activeActionId: null, failureMessage: result.message };
                        notify();
                        return;
                    }
                }
            } catch {
                // 例外の内部情報は利用者向けの案内に含めない。
            }
            snapshot = { ...current, activeActionId: null, failureMessage: FAILURE_MESSAGE };
            notify();
        },
    };
}
