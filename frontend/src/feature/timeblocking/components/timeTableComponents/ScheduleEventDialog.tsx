import CHButton from "@/components/CHButton";
import { useId } from "react";
import { Box, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import CHTypography from "@/components/CHTypography";
import "../timeblocking-typography.css";


import type CalendarEvent from "@/feature/schesuler/entity/calendarEvent";
import { prevDate, toDateString, toDateTimeString } from "@/utils/date";

const formatDateTime = (value: Date | undefined) => value && toDateTimeString(value).replace("T", " ");

/** 予定の詳細とスケジューラで編集するためのリンクを表示する。 */
const ScheduleEventDialog = ({ date, event, onClose }: { date: string; event: CalendarEvent; onClose: () => void }) => {
    const titleId = useId();
    const allDay = event.kind === "ALL_DAY";
    const fields = [
        ["開始", allDay && event.startDate ? toDateString(event.startDate) : formatDateTime(event.startAt)],
        ["終了", allDay && event.endDate ? toDateString(prevDate(event.endDate)) : formatDateTime(event.endAt)],
        ["カラー", event.color],
        ["メモ", event.memo],
    ];

    return (
        <Dialog open onClose={onClose} aria-labelledby={titleId} fullWidth maxWidth="xs">
            <DialogTitle id={titleId} sx={{ overflowWrap: "anywhere" }}>{event.title}</DialogTitle>
            <DialogContent>
                {allDay && <CHTypography>終日</CHTypography>}
                <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", gap: 1, m: 0 }}>
                    {fields.filter(([, value]) => value).map(([label, value]) => (
                        <Box key={label} sx={{ display: "contents" }}>
                            <CHTypography as="dt" weight="medium">{label}</CHTypography>
                            <CHTypography as="dd" className="ch-timeblocking-description">
                                {value}
                            </CHTypography>
                        </Box>
                    ))}
                </Box>
            </DialogContent>
            <DialogActions>
                {event.id !== undefined && (
                    <CHButton link={{ to: "/scheduler", state: { date, eventId: event.id } }} label="スケジューラで編集" />
                )}
                <CHButton variant="secondary" appearance="text" onClick={onClose} label="閉じる" />
            </DialogActions>
        </Dialog>
    );
};

export default ScheduleEventDialog;
