import { toHtmlColor } from "@/utils/color-palette";
import { getBlockDisplayWidth } from "../utils/blockValidation";
import { Paper } from "@mui/material"
import CHTypography from "@/components/CHTypography";
import { useContext, type ComponentPropsWithoutRef, type FC } from "react";

import type { DraggableBlock } from "../types/blockSourceTypes";
import TimeTableConfigure from "../contexts/TimeTableConfigure";


type TimeBlockViewProps = {
    source: DraggableBlock,
    ref?: React.Ref<HTMLDivElement>
} & ComponentPropsWithoutRef<typeof Paper>;

const TimeBlockView: FC<TimeBlockViewProps> = ({ source, ref, sx, ...rest }) => {
    
    const {
        slotHeight,
        slotMinutes,
    } = useContext(TimeTableConfigure);

    const height = Math.floor(getBlockDisplayWidth(source.width) * (slotHeight / slotMinutes));
    
    return (
        <Paper
            ref={ref}
            {...rest}
            sx={{
                bgcolor: toHtmlColor(source.color),
                color: "white",
                display: "inline-flex",
                overflowWrap: "anywhere",
                padding: "5px",
                zIndex: 1,
                height,
                width: "100%",
                ...sx,
            }}
        >
            <CHTypography variant="title" as="h6">{source.title}</CHTypography>
        </Paper>
    );
};

export default TimeBlockView;
