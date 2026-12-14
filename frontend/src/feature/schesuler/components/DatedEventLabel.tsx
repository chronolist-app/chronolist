import { Box } from "@mui/material";
import CHTypography from "@/components/CHTypography";

/** 通常予定の開始時刻を保ち、タイトルを残り幅で一行に省略表示する。 */
const DatedEventLabel = ({ title, startTime }: { title: string; startTime: string }) => (
    <Box sx={{ display: "flex", alignItems: "center", minWidth: 0, width: "100%", gap: 0.5, px: 0.5, py: 0.25,
        "& > span:first-of-type": { display: "block", flexShrink: 0 },
        "& > span:last-of-type": { display: "block", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" } }}>
        <CHTypography as="span" variant="inherit" whiteSpace="nowrap">{startTime}</CHTypography>
        <CHTypography as="span" variant="inherit" whiteSpace="nowrap">{title}</CHTypography>
    </Box>
);

export default DatedEventLabel;
