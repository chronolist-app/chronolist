import { Divider, Skeleton, Stack } from "@mui/material";
import type { ReactNode } from "react";
import CHTypography from "@/components/CHTypography";
import LogoutButton from "@/feature/login/components/LoggingOutButton";
import type { useCurrentUser } from "@/feature/login/hooks/use-current-user";

/** 本人情報の取得状態、ログアウト操作と設定項目の一覧を表示する。 */
export default function SettingsTop({ user, children }: {
    user: ReturnType<typeof useCurrentUser>;
    children?: ReactNode;
}) {
    return <Stack spacing={3} sx={{ p: 3 }}>
        <Stack spacing={2} alignItems="center" sx={{ pt: 2 }}>
            {user.status === "success" ? <CHTypography variant="title" as="p" style={{ overflowWrap: "anywhere", textAlign: "center" }}>{user.loginId}</CHTypography>
                : user.status === "error" ? <CHTypography style={{ textAlign: "center" }}>ユーザー情報を取得できませんでした</CHTypography>
                    : <Skeleton role="status" aria-label="ユーザー情報を読み込み中" width="70%" height={32} sx={{ bgcolor: "rgba(255,255,255,0.2)" }} />}
            <LogoutButton appearance="drawer" />
        </Stack>
        <Divider sx={{ borderColor: "#475569" }} />
        {children}
    </Stack>;
}
