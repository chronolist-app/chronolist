import { useContext } from 'react';
import { ErrorDialogContext } from './error-dialog-context';
import type { ErrorDialogApi } from './types';

/**
 * 重大エラーの表示を要求する共通操作を取得する。
 * @throws ErrorDialogProviderの外側から呼ばれた場合。
 */
export function useErrorDialog(): ErrorDialogApi {
    const context = useContext(ErrorDialogContext);
    if (context === null) throw new Error('useErrorDialogはErrorDialogProviderの内側で使用してください。');
    return context;
}
