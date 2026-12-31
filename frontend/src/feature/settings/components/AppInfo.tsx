import { Box, Divider, Link, Stack } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import CHTypography from "@/components/CHTypography";
import logo from "@/assets/logo.png";

/** 共通ロゴ、リポジトリと開発者のクレジットを表示する。 */
export default function AppInfo() {
    return (
        <Stack spacing={3} alignItems="center" sx={{ p: 3, textAlign: "center" }}>
            <Box component="img" src={logo} alt="Chronolist ロゴ" sx={{ width: 128, maxWidth: "100%", height: "auto" }} />
            <Link href="https://github.com/chronolist-app/chronolist" target="_blank" rel="noopener noreferrer"
                sx={{ color: "#7DD3FC", display: "inline-flex", alignItems: "center", gap: 1 }}>
                GitHub<OpenInNewIcon fontSize="small" />
            </Link>
            <Divider flexItem sx={{ "&::before, &::after": { borderColor: "rgba(255, 255, 255, 0.3)" } }}>
                <CHTypography variant={"label"}>Developers</CHTypography>
            </Divider>
            <Stack spacing={1}>
                <CHTypography>magu1436</CHTypography>
                <CHTypography>konoma1103</CHTypography>
                <CHTypography>milk0924</CHTypography>
            </Stack>
            <CHTypography variant="bodySmall">© Chronolist</CHTypography>
        </Stack>
    )
}
