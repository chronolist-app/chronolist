import { Box } from "@mui/material";
import CHTypography from "@/components/CHTypography";

/** 終日予定のタイトルを、残り幅に合わせて一行で省略表示する。 */
const AllDayEventLabel = ({ title }: { title: string }) => (
    <Box sx={{ display: "flex", alignItems: "center", minWidth: 0, width: "100%", px: 0.5, py: 0.25,
        "& > span": { display: "block", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" } }}>
        <CHTypography as="span" variant="inherit" whiteSpace="nowrap">{title}</CHTypography>
    </Box>
);

export default AllDayEventLabel;
