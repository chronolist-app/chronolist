import { createContext } from 'react';
import type { ErrorDialogApi } from './types';

/** Provider配下へ重大エラーの表示要求だけを渡す。 */
export const ErrorDialogContext = createContext<ErrorDialogApi | null>(null);
