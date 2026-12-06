import { useId } from 'react';
import Dialog from '@mui/material/Dialog';
import Box from '@mui/material/Box';
import CHButton from '../CHButton';
import CHTypography from '../CHTypography';
import type { ErrorDialogSnapshot } from './types';

type ErrorDialogProps = { snapshot: ErrorDialogSnapshot; onExecute: (actionId: string) => Promise<void> };

/** 復旧が確認されるまで通常操作を遮り、重大エラーと復旧手段を表示する。 */
const ErrorDialog = ({ snapshot, onExecute }: ErrorDialogProps) => {
    const titleId = useId();
    const descriptionId = useId();
    const activeAction = snapshot?.actions.find(action => action.id === snapshot.activeActionId);
    return <Dialog open={snapshot !== null} disableEscapeKeyDown scroll="paper" fullWidth maxWidth="sm"
        aria-labelledby={titleId} aria-describedby={descriptionId}
        slotProps={{ paper: { role: 'alertdialog', sx: { margin: { xs: '16px', sm: '32px' }, width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' }, maxHeight: 'calc(100% - 32px)', borderRadius: '12px' } } }}
        sx={{ zIndex: theme => Math.max(2100, theme.zIndex.snackbar + 1) }}>
        {snapshot && <Box sx={{ overflowY: 'auto', padding: { xs: '24px 16px', sm: '24px' }, overflowWrap: 'anywhere' }}>
            <CHTypography id={titleId} variant="title" as="h2">{snapshot.error.title}</CHTypography>
            <CHTypography id={descriptionId} style={{ marginTop: 16, whiteSpace: 'pre-wrap' }}>{snapshot.error.description}</CHTypography>
            <CHTypography role="status" aria-live="polite" variant="bodySmall" style={{ marginTop: activeAction ? 16 : 0 }}>
                {activeAction ? `${activeAction.label}を実行しています。` : ''}
            </CHTypography>
            {snapshot.failureMessage && <CHTypography role="alert" color="danger" variant="bodySmall" style={{ marginTop: 16 }}>{snapshot.failureMessage}</CHTypography>}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', '& > button': { flexShrink: 0 } }}>
                {snapshot.actions.map((action, index) => <CHButton key={action.id}
                    label={action.id === snapshot.activeActionId ? '実行中…' : action.label}
                    variant={index === 0 ? 'primary' : 'secondary'} appearance={index === 0 ? 'contained' : 'outlined'}
                    disabled={snapshot.activeActionId !== null} onClick={() => { void onExecute(action.id); }} />)}
            </Box>
        </Box>}
    </Dialog>;
};

export default ErrorDialog;
