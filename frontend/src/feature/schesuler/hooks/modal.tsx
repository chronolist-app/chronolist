import { useCallback, useContext, useId, useState } from "react";
import dayjs, { Dayjs } from 'dayjs';
import type { ScheduleKind } from "../types/statics";
import { Stack } from "@mui/material";
import CHTypography from "@/components/CHTypography";
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import CHDropdown from "@/components/CHDropdown";
import useModal from "@/hooks/use-modal";
import CalendarEvent from "../entity/calendarEvent";
import { fromInclusiveAllDayRange, fromTimedRange } from "../entity/allDayRange";
import { prevDate } from "@/utils/date";
import CHCheckbox from "@/components/CHCheckbox";
import registerEvent from "../api/register";
import CalendarEventsContext from "../components/contexts/calendar-events-context";
import SelectedCalendarEventContext from "../components/contexts/selected-event";
import CHTextField from "@/components/CHTextField";
import CHDateTimePicker from "@/components/CHDateTimePicker";
import CHDatePicker from "@/components/CHDatePicker";


/** 予定の作成フォームと、入力・保存操作を提供する。 */
const useRegisterEventModal = () => {
    const colorId = useId();
    const [ values, setValues ] = useState(initialModalFormValues());
    const { setEvents } = useContext(CalendarEventsContext);
    const { setEventClientId: setSelectedEventId } = useContext(SelectedCalendarEventContext);

    const [ errorMessages, setErrorMessages ] = useState<{
        title: string | null;
        start: string | null;
        end: string | null;
    }>({
        title: null,
        start: null,
        end: null
    });

    const renderStartDateTimeField = () => {
        const props = {
            value: values.start,
            slotProps: {
                textField: {
                    helperText: errorMessages.start,
                },
            },
            error: errorMessages.start !== null,
            onChange: (newValue: Dayjs | null) => {
                setValues((v) => ({ ...v, start: newValue }));
                setErrorMessages((v) => ({ ...v, start: null }));
            }
        }
        return (
            <CHDateTimePicker
                label="Start Date & Time"
                value={values.start?.toDate() ?? null}
                onChange={(newValue) => props.onChange(newValue === null ? null : dayjs(newValue))}
                helperText={errorMessages.start}
                error={errorMessages.start !== null}
            />
        )
    }
    const renderEndDateTimeField = () => {
        const props = {
            value: values.end,
            slotProps: {
                textField: {
                    helperText: errorMessages.end,
                },
            },
            error: errorMessages.end !== null,
            onChange: (newValue: Dayjs | null) => {
                setValues((v) => ({ ...v, end: newValue }));
                setErrorMessages((v) => ({ ...v, end: null }));
            }
        }
        if (values.kind === "ALL_DAY") {
            return (
                <Stack width={246} maxWidth="100%">
                    <CHDatePicker
                        fullWidth
                        label="End Date"
                        value={values.end === null ? null : values.end.toDate()}
                        onChange={(value) => props.onChange(value === null ? null : dayjs(value))}
                        minDate={values.start?.isValid() ? values.start.toDate() : undefined}
                        helperText={errorMessages.end}
                        error={errorMessages.end !== null}
                    />
                </Stack>
            );
        }
        return (
            <DateTimePicker 
                label="End Date & Time"
                {...props}
            />
        )
    }

    const handleChangeKind = (checked: boolean) => {
        const kind = checked ? "ALL_DAY" : "DATED";
        setValues((previous) => {
            const { start, end } = previous;
            if (kind === previous.kind || !start?.isValid() || !end?.isValid()) {
                return { ...previous, kind };
            }
            const range = kind === "ALL_DAY"
                ? fromTimedRange(start.toDate(), end.toDate())
                : fromInclusiveAllDayRange(start.toDate(), end.toDate());
            return {
                ...previous,
                kind,
                start: dayjs(range.start),
                end: dayjs(kind === "ALL_DAY" ? prevDate(range.end) : range.end),
            };
        });
    };

    const renderModalBody = () => (
        <Stack direction={"column"} alignItems={"center"} spacing={2}>
            <CHTextField
                label="Title"
                value={values.title}
                onChange={(e) => {
                    setValues((v) => ({ ...v, title: e.target.value }));
                    setErrorMessages((v) => ({ ...v, title: null }));
                }}
                fullWidth
                helperText={errorMessages.title}
                error={errorMessages.title !== null}
            />
            <Stack direction={"column"} alignItems={"end"} spacing={1}>
                <Stack direction={"row"} alignItems={"center"}>
                    <CHTypography>終日</CHTypography>
                    <CHCheckbox checked={values.kind === "ALL_DAY"} onChange={handleChangeKind} aria-label="終日" />
                </Stack>
                <Stack direction={"column"} spacing={1} alignItems={"center"}>
                    {values.kind === "ALL_DAY" ? (
                        // 終日の開始日と終了日を同じ幅に揃える。
                        <Stack width={246} maxWidth="100%">
                            <CHDatePicker
                                fullWidth
                                label="Start Date"
                                value={values.start === null ? null : values.start.toDate()}
                                onChange={(value) => {
                                    setValues((v) => ({ ...v, start: value === null ? null : dayjs(value) }));
                                    setErrorMessages((v) => ({ ...v, start: null }));
                                }}
                                helperText={errorMessages.start}
                                error={errorMessages.start !== null}
                            />
                        </Stack>
                    ) : renderStartDateTimeField()}
                    <ArrowDownwardIcon />
                    {renderEndDateTimeField()}
                </Stack>
            </Stack>
            <Stack direction="column" style={{ width: "100%" }}>
                <label htmlFor={colorId}><CHTypography as="span" variant="inherit">カラー</CHTypography></label>
                <CHDropdown
                    id={colorId}
                    options={["BLACK", "RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "PURPLE", "PINK"].map(color => ({ value: color, label: color }))}
                    onChange={(color) => setValues((v) => ({ ...v, color }))}
                    value={values.color}
                    fullWidth
                />
            </Stack>
            <CHTextField
                label="Memo"
                value={values.memo}
                multiline
                rows={3}
                onChange={(e) => setValues((v) => ({ ...v, memo: e.target.value }))}
                fullWidth
            />
        </Stack>
    );

    const validate = () => {
        if (values.title === "") {
            setErrorMessages((v) => ({ ...v, title: "タイトルを入力してください" }));
            return false;
        }
        if (!values.start?.isValid()) {
            setErrorMessages((v) => ({ ...v, start: "開始日時を入力してください" }));
            return false;
        }
        if (!values.end?.isValid()) {
            setErrorMessages((v) => ({ ...v, end: "終了日時を入力してください" }));
            return false;
        }
        if (values.kind === "ALL_DAY" && values.end.isBefore(values.start, "day")) {
            setErrorMessages((v) => ({ ...v, end: "終了日は開始日以降を指定してください" }));
            return false;
        }
        return true;
    }

    const handleSubmit = async () => {
        // テスト出力
        console.log("submit");
        console.log(values);

        if (!validate()) {
            return;
        }

        // API呼び出し
        const event = values2event(values);
        setEvents((events) => [...events, event]);
        setSelectedEventId(event.clientId);
        const id = await registerEvent(event);
        event.id = id;

        // テスト出力
        console.log(`id: ${id}`);

        handleCancel();
    }

    const handleCancel = () => {
        setValues(initialModalFormValues());
        setErrorMessages({
            title: null,
            start: null,
            end: null
        });
    }

    const { modal, toggleModalShow } = useModal({
        title: "新しい予定を作成",
        isOpen: false,
        acceptButtonlabel: "Create",
        onAccept: handleSubmit,
        cancelButtonlabel: "Cancel",
        onCancel: handleCancel,
        children: renderModalBody(),
    });

    const setDates = useCallback((start: Date, end: Date) => setValues((v) => ({
        ...v,
        start: dayjs(start),
        end: dayjs(end),
    })), [setValues]);

    return { modal, toggleModalShow, setDates };
}

interface ModalFormValues {
    title: string;
    kind: ScheduleKind;
    start: Dayjs | null;
    end: Dayjs | null;
    color: string;
    memo: string;
};

const initialModalFormValues = (): ModalFormValues => {
    return {
        title: "",
        kind: "ALL_DAY",
        start: dayjs(),
        end: dayjs(),
        color: "BLACK",
        memo: "",
    }
};

const values2event = (v: ModalFormValues): CalendarEvent => {
    if (!v.start || !v.end) throw new Error("Invalid date.");
    const start = v.start.toDate();
    const end = v.end.toDate();
    const range = v.kind === "ALL_DAY" ? fromInclusiveAllDayRange(start, end) : { start, end };
    return new CalendarEvent({ ...range, kind: v.kind, title: v.title, color: v.color, memo: v.memo });
};

export default useRegisterEventModal;
