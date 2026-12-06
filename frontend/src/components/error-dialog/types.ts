/** 復旧が確認できたかと、利用者向けの失敗案内を表す。 */
export type RecoveryResult = { success: true } | { success: false; message?: string };

/** 重大エラーから復旧するための選択肢。遷移先はアプリ内パスを指定する。 */
export type ErrorDialogAction = { id: string; label: string } & (
    | { type: 'recover'; run: () => RecoveryResult | Promise<RecoveryResult> }
    | { type: 'navigate'; to: string }
    | { type: 'reload' }
);

/** 重大エラーの表示内容と、表示順に並べた復旧手段。 */
export type ErrorDialogOptions = { title: string; description: string; actions?: readonly ErrorDialogAction[] };

/** 画面から重大エラーの表示を要求する公開操作。 */
export type ErrorDialogApi = { showError: (options: ErrorDialogOptions) => void };

/** 表示内容、実行中の操作、復旧失敗の案内をまとめた状態。未表示時はnull。 */
export type ErrorDialogSnapshot = {
    error: ErrorDialogOptions;
    actions: readonly ErrorDialogAction[];
    activeActionId: string | null;
    failureMessage: string | null;
} | null;
