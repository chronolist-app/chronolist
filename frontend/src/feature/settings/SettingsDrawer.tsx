import { Box, IconButton, SwipeableDrawer } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useCurrentUser } from "@/feature/login/hooks/use-current-user";
import SettingsTop from "./components/SettingsTop";

/** 右端の設定パネルを表示し、閉じる操作と本人情報の取得を管理する。 */
export default function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
    const user = useCurrentUser(open);
    return <SwipeableDrawer anchor="right" open={open} onClose={onClose} onOpen={() => {}} disableSwipeToOpen
        slotProps={{ paper: { role: "dialog", "aria-label": "設定", "aria-modal": true,
            sx: { width: { xs: "80vw", sm: 360 }, bgcolor: "#1E293B", color: "#FFFFFF" } } }}>
        <Box sx={{ display: "flex", justifyContent: "flex-end", bgcolor: "#334155", p: 1 }}>
            <IconButton aria-label="閉じる" onClick={onClose} sx={{ color: "inherit" }}><CloseIcon /></IconButton>
        </Box>
        <SettingsTop user={user} />
    </SwipeableDrawer>;
}
