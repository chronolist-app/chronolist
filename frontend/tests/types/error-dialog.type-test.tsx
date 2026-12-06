import type { ErrorDialogAction, RecoveryResult } from '../../src/components/error-dialog/types';
import { useErrorDialog } from '../../src/components/error-dialog/use-error-dialog';

type PublicApi = ReturnType<typeof useErrorDialog>;
const checkPublicApi = (api: PublicApi) => {
    api.showError({ title: '重大エラー', description: '復旧してください', actions: [{ id: 'reload', label: '再読み込み', type: 'reload' }] });
    // @ts-expect-error 無条件に閉じる操作は公開しない
    api.close();
    // @ts-expect-error 無条件に解除する操作は公開しない
    api.dismiss();
    // @ts-expect-error 説明は必須
    api.showError({ title: '重大エラー' });
};
void checkPublicApi;

const sync: ErrorDialogAction = { id: 'sync', label: '復旧', type: 'recover', run: () => ({ success: true }) };
const asyncAction: ErrorDialogAction = { id: 'async', label: '復旧', type: 'recover', run: async () => ({ success: false, message: '再試行してください' }) };
const navigate: ErrorDialogAction = { id: 'login', label: 'ログイン', type: 'navigate', to: '/login' };
const reload: ErrorDialogAction = { id: 'reload', label: '再読み込み', type: 'reload' };
// @ts-expect-error 未定義の種別は受け付けない
const invalidType: ErrorDialogAction = { id: 'close', label: '閉じる', type: 'close' };
// @ts-expect-error 遷移先は必須
const missingTo: ErrorDialogAction = { id: 'login', label: 'ログイン', type: 'navigate' };
// @ts-expect-error 復旧処理は必須
const missingRun: ErrorDialogAction = { id: 'recover', label: '復旧', type: 'recover' };
// @ts-expect-error ラベルは必須
const missingLabel: ErrorDialogAction = { id: 'reload', type: 'reload' };
// @ts-expect-error 復旧は明示的な成功結果を返す
const invalidRun: ErrorDialogAction = { id: 'recover', label: '復旧', type: 'recover', run: () => true };
// @ts-expect-error Promiseでも明示的な成功結果が必要
const invalidAsync: ErrorDialogAction = { id: 'recover', label: '復旧', type: 'recover', run: async () => undefined };
// @ts-expect-error 成功判定にはboolean以外を指定できない
const invalidResult: RecoveryResult = { success: 'true' };
void [sync, asyncAction, navigate, reload, invalidType, missingTo, missingRun, missingLabel, invalidRun, invalidAsync, invalidResult];
