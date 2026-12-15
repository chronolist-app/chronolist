import { createContext, useContext, useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import dayjs from "dayjs";
import "dayjs/locale/ja";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import { enUS, jaJP } from "@mui/x-date-pickers/locales";
import { useIsValidValue, usePickerContext, usePickerTranslations } from "@mui/x-date-pickers/hooks";
import type { PickersActionBarProps } from "@mui/x-date-pickers/PickersActionBar";
import { PickerDay, type PickerDayProps } from "@mui/x-date-pickers/PickerDay";
import Button from "@mui/material/Button";
import DialogActions from "@mui/material/DialogActions";
import { useDateTimePickerLocale } from "./date-time-picker-locale";

const CompletionContext = createContext<(value: dayjs.Dayjs | null) => void>(() => {});

/** dismiss由来のonAcceptと区別し、明示的な確定だけを通知する。 */
const CompletionActionBar = ({ actions, ...props }: PickersActionBarProps) => {
    const picker = usePickerContext();
    const translations = usePickerTranslations();
    const isValid = useIsValidValue();
    const complete = useContext(CompletionContext);
    const accept = () => {
        picker.acceptValueChanges();
        if (isValid(picker.value)) complete(picker.value);
    };
    const handlers = {
        clear: [picker.clearValue, translations.clearButtonLabel],
        cancel: [picker.cancelValueChanges, translations.cancelButtonLabel],
        accept: [accept, translations.okButtonLabel],
        today: [picker.setValueToToday, translations.todayButtonLabel],
        next: [picker.goToNextStep, translations.nextStepButtonLabel],
        nextOrAccept: picker.hasNextStep ? [picker.goToNextStep, translations.nextStepButtonLabel] : [accept, translations.okButtonLabel],
    } satisfies Record<string, [() => void, ReactNode]>;
    if (!actions?.length) return null;
    return <DialogActions {...props}>{actions.map(action => {
        const [handler, label] = handlers[action];
        return <Button key={action} onClick={handler}>{label}</Button>;
    })}</DialogActions>;
};

/** desktopの日付専用入力は、標準の日選択による確定を維持する。 */
const CompletionDay = (props: PickerDayProps) => {
    const { variant } = usePickerContext();
    const isValid = useIsValidValue();
    const complete = useContext(CompletionContext);
    return <PickerDay {...props} onDaySelect={date => {
        props.onDaySelect(date);
        if (variant === "desktop" && isValid(date)) complete(date);
    }} onKeyDown={(event, date) => {
        props.onKeyDown?.(event, date);
        if (variant === "desktop" && !props.disabled && (event.key === "Enter" || event.key === " ") && isValid(date)) complete(date);
    }} />;
};

/**
 * ローカル日時をDateで受け渡す制御型入力の公開契約。
 * nullは空値、Invalid Dateは解析不能値。onChangeでも両方を通知する。
 * 書式と操作文言は内部ロケールで統一する。
 * 日付／時刻専用モードは非編集成分を保持し、日付の空値からの入力は午前0時となる。
 */
export type CHDateTimePickerProps = {
    value: Date | null;
    onChange: (value: Date | null) => void;
    mode?: "date" | "time" | "datetime";
    onEditComplete?: (value: Date | null) => void;
    autoFocus?: boolean;
    className?: string;
    style?: CSSProperties;
    label?: ReactNode;
    helperText?: ReactNode;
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
    value, onChange, mode = "datetime", label, helperText,
    onEditComplete, autoFocus, className, style,
    required, disabled, readOnly, error, size, fullWidth, id, name,
    "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
}: CHDateTimePickerProps) => {
    const generatedId = useId();
    const locale = useDateTimePickerLocale();
    const inputId = id || generatedId;
    const timestamp = value === null ? null : value.getTime();
    // Dateの参照だけが変わった再描画でも、入力中のセクションをリセットしない。
    const internalValue = useMemo(() => timestamp === null ? null : dayjs(timestamp), [timestamp]);
    const fieldRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const openRef = useRef(false);
    const closingRef = useRef(false);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const completedRef = useRef(false);
    const latestRef = useRef(value);
    const retainedValueRef = useRef(internalValue?.isValid() ? internalValue : null);
    const notifiedTimestampRef = useRef<number | null | undefined>(undefined);
    const blurTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => {
        latestRef.current = value;
        if (internalValue?.isValid()) retainedValueRef.current = internalValue;
        // 自分が通知した途中のnullは、同じ編集の非表示成分を失わせない。
        else if (!Object.is(timestamp, notifiedTimestampRef.current)) retainedValueRef.current = null;
    }, [value, internalValue, timestamp]);
    useEffect(() => () => {
        clearTimeout(blurTimerRef.current);
        clearTimeout(closeTimerRef.current);
    }, []);
    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (openRef.current && event.key === "Escape") event.preventDefault();
        };
        document.addEventListener("keydown", handleEscape, true);
        return () => document.removeEventListener("keydown", handleEscape, true);
    }, []);
    /** Dateの非編集成分を保持し、UTCや文字列を経由せず変換する。 */
    const toDate = (next: dayjs.Dayjs | null): Date | null => {
        if (next === null) return null;
        if (!next.isValid()) return new Date(NaN);
        const previous = internalValue?.isValid() ? internalValue : retainedValueRef.current;
        if (mode === "date") return (previous ? next.hour(previous.hour()).minute(previous.minute()).second(previous.second()).millisecond(previous.millisecond()) : next.startOf("day")).toDate();
        if (mode === "time" && previous) return previous.hour(next.hour()).minute(next.minute()).toDate();
        return (previous ? next.second(previous.second()).millisecond(previous.millisecond()) : next).toDate();
    };
    /** 同一編集のキー確定後blurを含め、二重通知を防ぐ。 */
    const complete = () => {
        if (completedRef.current || disabled || readOnly) return;
        completedRef.current = true;
        // 空値として終えた編集から、新しい編集へ日時成分を持ち越さない。
        if (latestRef.current === null || Number.isNaN(latestRef.current.getTime())) retainedValueRef.current = null;
        onEditComplete?.(latestRef.current);
    };
    const containsFocus = (target: EventTarget | null) => target instanceof Node && Boolean(fieldRef.current?.contains(target) || popupRef.current?.contains(target));
    const focusHandlers = {
        onFocusCapture: (event: React.FocusEvent) => {
            clearTimeout(blurTimerRef.current);
            if (!containsFocus(event.relatedTarget) && !openRef.current && !closingRef.current) completedRef.current = false;
        },
        onBlurCapture: () => {
            clearTimeout(blurTimerRef.current);
            blurTimerRef.current = setTimeout(() => {
                if (!openRef.current && !closingRef.current && !containsFocus(document.activeElement)) complete();
            }, 0);
        },
    };
    const helper = typeof helperText === "number" || typeof helperText === "bigint" ? String(helperText) : helperText;
    const description = [describedBy, helper ? `${inputId}-helper-text` : undefined].filter(Boolean).join(" ") || undefined;
    const props = {
        value: internalValue,
        onChange: (next: dayjs.Dayjs | null) => {
            latestRef.current = toDate(next);
            notifiedTimestampRef.current = latestRef.current === null ? null : latestRef.current.getTime();
            completedRef.current = false;
            onChange(latestRef.current);
        },
        onOpen: () => {
            openRef.current = true;
            completedRef.current = false;
        },
        onClose: () => {
            openRef.current = false;
            closingRef.current = true;
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = setTimeout(() => { closingRef.current = false; }, 0);
        },
        autoFocus, label, disabled, readOnly, name,
        slots: { actionBar: CompletionActionBar, ...(mode === "date" ? { day: CompletionDay } : {}) },
        slotProps: {
            ...(mode !== "time" ? {} : { actionBar: { actions: ["cancel", "accept"] as ("cancel" | "accept")[] } }),
            desktopPaper: { ref: popupRef, ...focusHandlers },
            mobilePaper: { ref: popupRef, ...focusHandlers },
            textField: {
                ref: fieldRef, className, style, ...focusHandlers,
                onKeyDownCapture: onEditComplete ? (event: React.KeyboardEvent) => {
                    // 開閉・クリアボタンのEnterは、標準のボタン操作として扱う。
                    if (event.target instanceof Element && event.target.closest("button")) return;
                    if (!openRef.current && (event.key === "Enter" || event.key === "Escape")) {
                        event.preventDefault();
                        event.stopPropagation();
                        complete();
                    }
                } : undefined,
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
    const translation = { ja: jaJP, en: enUS }[locale];
    return <CompletionContext.Provider value={next => { latestRef.current = toDate(next); complete(); }}>
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={locale}
            localeText={translation.components.MuiLocalizationProvider.defaultProps.localeText}>
            {mode === "date" ? <DatePicker {...props} /> : mode === "time" ? <TimePicker {...props} /> : <DateTimePicker {...props} />}
        </LocalizationProvider>
    </CompletionContext.Provider>;
};

export default CHDateTimePicker;
