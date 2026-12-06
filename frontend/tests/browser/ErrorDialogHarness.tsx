import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ErrorDialogProvider from '../../src/components/error-dialog/ErrorDialogProvider';
import { useErrorDialog } from '../../src/components/error-dialog/use-error-dialog';
import type { RecoveryResult } from '../../src/components/error-dialog/types';

let complete: ((result: RecoveryResult) => void) | undefined;
const documentId = crypto.randomUUID();

/** 実際の公開フックと復旧処理を操作する独立検証画面。 */
export default function ErrorDialogHarness() {
    const { showError } = useErrorDialog();
    const description = '保存した内容を確認できません。復旧方法を選んでください。';
    return <>
        <p data-testid="document-id">{documentId}</p>
        {location.search.includes('destination=1') && <h1>遷移先の新しいdocument</h1>}
        <button onClick={() => {
            showError({ title: '重大エラー', description, actions: [
                { id: 'retry', label: '再試行', type: 'recover', run: () => new Promise(resolve => { complete = resolve; }) },
                { id: 'navigate', label: '別の画面へ', type: 'navigate', to: '/tests/browser/error-dialog.html?destination=1' },
            ] });
            showError({ title: '後続のエラー', description: '上書きしない' });
        }}>通常表示</button>
        <button onClick={() => showError({ title: '再読み込みの確認', description })}>既定表示</button>
        <button onClick={() => showError({ title: '長い内容の確認', description: description.repeat(25), actions: Array.from({ length: 8 }, (_, index) => ({
            id: String(index), label: `復旧方法${index + 1}：長いラベルでも内容を省略せずに表示する選択肢`, type: 'recover', run: () => ({ success: true }),
        })) })}>長文表示</button>
        <button data-testid="complete-failure" onClick={() => complete?.({ success: false, message: '接続を確認して再試行してください。' })}>失敗完了</button>
        <button data-testid="complete-success" onClick={() => complete?.({ success: true })}>成功完了</button>
    </>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><ErrorDialogProvider><ErrorDialogHarness /></ErrorDialogProvider></StrictMode>);
