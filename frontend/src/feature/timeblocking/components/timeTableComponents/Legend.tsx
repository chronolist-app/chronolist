import { Box } from "@mui/material";
import CHTypography from "@/components/CHTypography";
import "../timeblocking-typography.css";
import { useContext } from "react";
import TimeTableConfigure from "../../contexts/TimeTableConfigure";

/**
 * 予定とタイムブロックに共通する時刻目盛りを描画する。
 */
const Legend = () => {
    const { gridSize, startTime, slotHeight, slotMinutes } = useContext(TimeTableConfigure);
    const slotCount = 24 * 60 / slotMinutes;

    return (
        <Box sx={{ gridArea: "legend", display: "grid", alignContent: "start", justifyItems: "end" }}>
            {Array.from({ length: slotCount + 1 }, (_, slot) => {
                const time = startTime.add(slot * slotMinutes);
                return (
                    <CHTypography
                        key={slot}
                        variant={time.minute === 0 ? "bodySmall" : "caption"}
                        className="ch-timeblocking-legend"
                        style={{
                            top: slot * slotHeight,
                            borderTopWidth: gridSize,
                        }}
                    >
                        {time.toString()}
                    </CHTypography>
                );
            })}
        </Box>
    );
};

export default Legend;
