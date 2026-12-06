import type { FC } from "react";
import { Stack } from "@mui/material";
import CHTypography from "@/components/CHTypography";
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';

import CHCheckbox from "@/components/CHCheckbox";
import EditableDateText from "@/components/EditableDateText";
import EditableDateTimeText from "@/components/EditableDateTimeText";
import type { ScheduleKind } from "../../types/statics"


type TimeProps = {
    kind: ScheduleKind,
    start: Date,
    end: Date,
    onChangeStart: (start: Date) => void,
    onChangeEnd: (end: Date) => void,
    onChangeKind: (kind: ScheduleKind) => void
}

type AllDayCheckBoxProps = {
    kind: ScheduleKind,
    onChangeKind: (kind: ScheduleKind) => void,
}

type DateTimeBox = {
    kind: ScheduleKind,
    time: Date,
    minDate?: Date,
    onChange: (time: Date) => void,
}

/** 予定の通常・終日切替と、開始・終了の日時編集を表示する。 */
const Time: FC<TimeProps> = ({
    kind,
    start,
    end,
    onChangeStart,
    onChangeEnd,
    onChangeKind
}) => {

    return (
        <>
            <Stack direction={"column"} alignItems={"center"} spacing={2}>
                <AllDayCheckBox kind={kind} onChangeKind={onChangeKind} />
                <DateTimeBox kind={kind} time={start} onChange={onChangeStart} />
                <ArrowDownwardIcon />
                <DateTimeBox kind={kind} time={end} minDate={start} onChange={onChangeEnd} />
            </Stack>
        </>
    )
};

const AllDayCheckBox: FC<AllDayCheckBoxProps> = ({kind, onChangeKind}) => {
    return (
        <>
            <Stack direction={"row"} alignItems={"center"} sx={{justifyContent: "flex-end", width: "100%"}}>
                <CHTypography>終日</CHTypography>
                <CHCheckbox checked={kind === "ALL_DAY"} onChange={(checked) => onChangeKind(checked ? "ALL_DAY" : "DATED")} aria-label="終日" />
            </Stack>
        </>
    );
}

const DateTimeBox: FC<DateTimeBox> = ({kind, time, minDate, onChange}) => {
    const isAllDay = kind === "ALL_DAY";

    if (isAllDay) return <EditableDateText value={time} minDate={minDate} onChange={onChange} />;

    return <EditableDateTimeText value={time} onChange={onChange} />;
}

export default Time;
