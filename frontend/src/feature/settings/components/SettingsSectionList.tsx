import { Box, ButtonBase, Stack } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useNavigate } from "react-router-dom";
import CHTypography from "@/components/CHTypography";
import { SETTINGS_SECTIONS } from "../settings-sections";
import type { SettingsSection } from "../types";

/** 設定行の共通表示と、方式に応じた遷移・開閉を提供する。 */
export default function SettingsSectionList({ onClose, onSelect }: {
    onClose: () => void;
    onSelect: (section: Extract<SettingsSection, { type: "drawer" }>) => void;
}) {
    const navigate = useNavigate();
    return <Stack spacing={2}>
        {SETTINGS_SECTIONS.map(section => {
            const content = <>
                <CHTypography as="span">{section.label}</CHTypography>
                <Box component="span" sx={{ color: "#7DD3FC", display: "flex", flexShrink: 0 }}>
                    {section.type === "same-tab" ? <ArrowForwardIcon />
                        : section.type === "new-tab" ? <OpenInNewIcon /> : <ChevronRightIcon />}
                </Box>
            </>;
            const sx = { bgcolor: "#334155", color: "inherit", borderRadius: 2, p: 2,
                display: "flex", justifyContent: "space-between", gap: 2, textAlign: "left", width: "100%",
                "&:hover, &:focus-visible": { bgcolor: "#475569" } } as const;
            return section.type === "new-tab"
                ? <ButtonBase key={section.label} component="a" href={section.destination} target="_blank" rel="noopener noreferrer" sx={sx}>{content}</ButtonBase>
                : <ButtonBase key={section.label} sx={sx} onClick={() => {
                    if (section.type === "drawer") onSelect(section);
                    else { onClose(); navigate(section.destination); }
                }}>{content}</ButtonBase>;
        })}
    </Stack>;
}
