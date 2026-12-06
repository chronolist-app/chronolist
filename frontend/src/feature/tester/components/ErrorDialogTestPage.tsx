import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { useSnackbar } from 'notistack';
import { useErrorDialog } from '@/components/error-dialog/use-error-dialog';
import type { ErrorDialogAction, RecoveryResult } from '@/components/error-dialog/types';
import { notifyApiNotice } from '@/utils/apiNotice';

const TITLE = '重大エラーの確認';
const DESCRIPTION = '復旧するまで通常操作を中断します。';

/** 共通フックから重大エラーの表示と復旧手段を確認するページ。 */
const ErrorDialogTestPage = () => {
    const { showError } = useErrorDialog();
    const { enqueueSnackbar } = useSnackbar();
    const [noticeActionCount, setNoticeActionCount] = useState(0);
    const success: ErrorDialogAction = { id: 'success', label: '復旧を確認', type: 'recover', run: () => ({ success: true }) };
    const failure: ErrorDialogAction = { id: 'failure', label: '復旧失敗', type: 'recover', run: () => ({ success: false, message: '復旧できませんでした。別の操作を選択できます。' }) };
    const retry: ErrorDialogAction = {
        id: 'retry', label: '非同期で再試行', type: 'recover',
        run: () => new Promise<RecoveryResult>(resolve => setTimeout(() => resolve({ success: true }), 1000)),
    };
    const navigate: ErrorDialogAction = { id: 'login', label: 'ログイン画面へ', type: 'navigate', to: '/login' };
    const reload: ErrorDialogAction = { id: 'reload', label: '再読み込み', type: 'reload' };
    const show = (actions?: readonly ErrorDialogAction[], description = DESCRIPTION) => showError({ title: TITLE, description, actions });

    return <main className="p-3">
        <h1>重大エラーDialog</h1>
        <p>各ボタンから共通基盤へ表示を要求します。再読み込みとログイン画面への移動はページ全体を切り替えます。</p>
        <div>
            <Button className="m-2" onClick={() => show()}>既定の再読み込み</Button>
            <Button className="m-2" onClick={() => show([success])}>同期復旧</Button>
            <Button className="m-2" onClick={() => show([retry])}>非同期復旧</Button>
            <Button className="m-2" onClick={() => show([navigate])}>ログイン画面への遷移</Button>
            <Button className="m-2" onClick={() => show([failure, retry, navigate, reload])}>複数の復旧操作</Button>
            <Button className="m-2" onClick={() => show([failure, retry, success, navigate, reload], Array.from({ length: 20 }, (_, index) => `${index + 1}. 長い説明でも最後の復旧操作までスクロールできます。`).join('\n'))}>長文と多数の操作</Button>
            <Button className="m-2" onClick={() => {
                show([success]);
                showError({ title: '後続エラー', description: 'この内容には上書きされません。' });
            }}>連続して表示要求</Button>
            <Button className="m-2" onClick={() => {
                notifyApiNotice('API通知の重なり確認');
                enqueueSnackbar('Snackbarの重なり確認', {
                    persist: true,
                    action: () => <button onClick={() => setNoticeActionCount(count => count + 1)}>背面の通知操作</button>,
                });
                show([success]);
            }}>既存通知と重ねる</Button>
        </div>
        <p data-testid="notice-action-count">通知操作回数: {noticeActionCount}</p>
    </main>;
};

export default ErrorDialogTestPage;
