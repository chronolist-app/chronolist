import { Box, IconButton, SwipeableDrawer } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useState } from "react";
import CHTypography from "@/components/CHTypography";
import { useCurrentUser } from "@/feature/login/hooks/use-current-user";
import SettingsTop from "./components/SettingsTop";
import SettingsSectionList from "./components/SettingsSectionList";
import type { SettingsSection } from "./types";

/** 右端の設定パネルを表示し、閉じる操作と本人情報の取得を管理する。 */
export default function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
    const user = useCurrentUser(open);
    const [selected, setSelected] = useState<Extract<SettingsSection, { type: "drawer" }> | null>(null);
    const close = () => { setSelected(null); onClose(); };
    const Content = selected?.destination;
    return <SwipeableDrawer anchor="right" open={open} onClose={close} onOpen={() => {}} disableSwipeToOpen
        slotProps={{ paper: { role: "dialog", "aria-label": "設定", "aria-modal": true,
            sx: { width: { xs: "80vw", sm: 360 }, bgcolor: "#1E293B", color: "#FFFFFF" } } }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "40px minmax(0, 1fr) 40px", alignItems: "center", bgcolor: "#334155", p: 1 }}>
            {selected ? <IconButton autoFocus aria-label="戻る" onClick={() => setSelected(null)} sx={{ color: "inherit" }}><ArrowBackIcon /></IconButton> : <Box />}
            {selected ? <CHTypography variant="title" as="h2" style={{ textAlign: "center", overflowWrap: "anywhere" }}>{selected.label}</CHTypography> : <Box />}
            <IconButton aria-label="閉じる" onClick={close} sx={{ color: "inherit" }}><CloseIcon /></IconButton>
        </Box>
        {Content ? <Content /> : <SettingsTop user={user}><SettingsSectionList onClose={close} onSelect={setSelected} /></SettingsTop>}
    </SwipeableDrawer>;
}
