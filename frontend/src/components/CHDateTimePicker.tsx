import { useId, useMemo, type ReactNode } from "react";
import dayjs from "dayjs";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

/**
 * ローカル日時をDateで受け渡す制御型入力の公開契約。
 * nullは空値、Invalid Dateは解析不能値。onChangeでも両方を通知する。
 * formatはYYYY、MM、DD、HH、hh、mm、Aと区切り文字に対応する。
 * 既定は日付がMM/DD/YYYY、日時がMM/DD/YYYY hh:mm A（英語ロケール）。
 * 日付のみモードは既存値の時刻を保持し、空値からの入力は午前0時となる。
 */
export type CHDateTimePickerProps = {
    value: Date | null;
    onChange: (value: Date | null) => void;
    mode?: "date" | "datetime";
    label?: ReactNode;
    helperText?: ReactNode;
    format?: string;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    error?: boolean;
    size?: "small" | "medium";
    fullWidth?: boolean;
    id?: string;
    name?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
};

/**
 * MUIのProviderと値変換を内包する日付／日時入力。
 * UTCやISO文字列へ変換せず、非表示の秒・ミリ秒を再描画で丸めない。
 * 入力途中は内部のセクション表示を維持し、通知値を親でそのまま制御する。
 */
const CHDateTimePicker = ({
    value, onChange, mode = "datetime", label, helperText, format,
    required, disabled, readOnly, error, size, fullWidth, id, name,
    "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
}: CHDateTimePickerProps) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const timestamp = value === null ? null : value.getTime();
    // Dateの参照だけが変わった再描画でも、入力中のセクションをリセットしない。
    const internalValue = useMemo(() => timestamp === null ? null : dayjs(timestamp), [timestamp]);
    const helper = typeof helperText === "number" || typeof helperText === "bigint" ? String(helperText) : helperText;
    const description = [describedBy, helper ? `${inputId}-helper-text` : undefined].filter(Boolean).join(" ") || undefined;
    const props = {
        value: internalValue,
        onChange: (next: dayjs.Dayjs | null) => {
            const startsNewDate = mode === "date" && (timestamp === null || Number.isNaN(timestamp));
            onChange(next === null ? null : (startsNewDate ? next.startOf("day") : next).toDate());
        },
        label, format, disabled, readOnly, name,
        slotProps: {
            textField: {
                id: inputId, helperText: helper, required, size, fullWidth,
                // error未指定時はMUIの解析エラー表示を維持する。
                ...(error === undefined ? {} : { error }),
                slotProps: {
                    input: {
                        ...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel }),
                        ...(labelledBy === undefined && ariaLabel === undefined ? {} : { "aria-labelledby": labelledBy }),
                        "aria-describedby": description,
                        slotProps: { sectionContent: { "aria-required": required } },
                    },
                },
            },
        },
    };
    return <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en">
        {mode === "date" ? <DatePicker {...props} /> : <DateTimePicker {...props} ampm={format ? !format.includes("H") : undefined} />}
    </LocalizationProvider>;
};

export default CHDateTimePicker;
