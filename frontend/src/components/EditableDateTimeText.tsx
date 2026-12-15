import { useRef, useState } from "react";
import { Stack } from "@mui/material";
import CHDateTimePicker from "./CHDateTimePicker";
import CHTypography from "./CHTypography";
import { useDateTimePickerLocale, type DateTimePickerLocale } from "./date-time-picker-locale";

type EditableDateTimeTextProps = {
    value: Date;
    onChange: (value: Date) => void;
};

const DISPLAY_LOCALES: Record<DateTimePickerLocale, string> = { ja: "ja-JP", en: "en-US" };

/** 日付と時刻をそれぞれダブルクリックで編集し、有効な確定値だけを分精度で通知する。 */
const EditableDateTimeText = ({ value, onChange }: EditableDateTimeTextProps) => {
    const locale = useDateTimePickerLocale();
    const [editing, setEditing] = useState<"date" | "time" | null>(null);
    const [draft, setDraft] = useState<Date | null>(value);
    const editingRef = useRef<"date" | "time" | null>(null);

    /** 編集開始時の値を複製し、直前の編集のdraftを持ち越さない。 */
    const startEditing = (mode: "date" | "time") => {
        setDraft(new Date(value.getTime()));
        editingRef.current = mode;
        setEditing(mode);
    };

    /** null・解析不能値は破棄し、編集していない側の成分は元の値を使う。 */
    const finishEditing = (next: Date | null) => {
        const mode = editingRef.current;
        if (mode === null) return;
        editingRef.current = null;
        setEditing(null);
        if (next === null || Number.isNaN(next.getTime())) return;
        const date = mode === "date" ? next : value;
        const time = mode === "time" ? next : value;
        onChange(new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.getHours(), time.getMinutes()));
    };

    const displayLocale = DISPLAY_LOCALES[locale];
    return <Stack direction="row" spacing={2} alignItems="center"
        sx={{ width: "100%", justifyContent: "center", flexWrap: "wrap", rowGap: 1 }}>
        {editing === "date" ? <CHDateTimePicker mode="date" value={draft} onChange={setDraft}
            onEditComplete={finishEditing} autoFocus size="small" aria-label="日付"
            style={{ width: "15rem", maxWidth: "100%" }} />
            : <CHTypography onDoubleClick={() => startEditing("date")}>
                {value.toLocaleDateString(displayLocale, { year: "numeric", month: "2-digit", day: "2-digit" })}
            </CHTypography>}
        {editing === "time" ? <CHDateTimePicker mode="time" value={draft} onChange={setDraft}
            onEditComplete={finishEditing} autoFocus size="small" aria-label="時刻"
            style={{ width: "10rem", maxWidth: "100%" }} />
            : <CHTypography onDoubleClick={() => startEditing("time")}>
                {value.toLocaleTimeString(displayLocale, { hour: "2-digit", minute: "2-digit" })}
            </CHTypography>}
    </Stack>;
};

export default EditableDateTimeText;
