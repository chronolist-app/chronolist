import CHButton from "@/components/CHButton";
import { Alert, CircularProgress, Stack } from "@mui/material";
import CHTypography from "@/components/CHTypography";
import type { RegionLoadStatus } from "../types/regionLoadTypes";

/** 領域ごとの取得状況と再試行操作を表示する。 */
const RegionLoadFeedback = ({ status, label, onRetry }: {
    status: RegionLoadStatus;
    label: string;
    onRetry: () => void;
}) => {
    if (status === "success") return null;
    if (status === "error") {
        return (
            <Alert severity="error" action={<CHButton variant="secondary" appearance="text" size="sm" onClick={onRetry} label="再試行" />}>
                {label}を読み込めませんでした。
            </Alert>
        );
    }
    return (
        <Stack role="status" direction="row" spacing={1} alignItems="center" sx={{ p: 1 }}>
            <CircularProgress size={20} aria-hidden="true" />
            <CHTypography>{label}を読み込み中…</CHTypography>
        </Stack>
    );
};

export default RegionLoadFeedback;
