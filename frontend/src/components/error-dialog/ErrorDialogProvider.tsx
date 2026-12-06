import { useState, useSyncExternalStore, type ReactNode } from 'react';
import ErrorDialog from './ErrorDialog';
import { ErrorDialogContext } from './error-dialog-context';
import { createErrorDialogController } from './error-dialog-controller';

/** 重大エラーの状態と単一のDialogを保持し、配下からの表示要求を受け付ける。 */
const ErrorDialogProvider = ({ children }: { children: ReactNode }) => {
    const [controller] = useState(() => createErrorDialogController({
        reload: () => window.location.reload(),
        navigate: to => window.location.replace(to),
    }));
    const [api] = useState(() => ({ showError: controller.showError }));
    const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
    return <ErrorDialogContext.Provider value={api}>
        {children}
        <ErrorDialog snapshot={snapshot} onExecute={controller.execute} />
    </ErrorDialogContext.Provider>;
};

export default ErrorDialogProvider;
