import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import dayjs from 'dayjs';
import 'dayjs/locale/ja';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { enUS, jaJP } from '@mui/x-date-pickers/locales';
import type { DateValidationError } from '@mui/x-date-pickers/models';

/** ローカル暦日を受け渡す共通日付欄。空・完成値の一部消去はnull、不正な完成日付はInvalid Dateで通知する。 */
export type CHDatePickerProps = {
    value: Date | null;
    onChange: (value: Date | null) => void;
    onEditComplete?: (value: Date | null) => void;
    autoFocus?: boolean;
    className?: string;
    style?: CSSProperties;
    label?: ReactNode;
    helperText?: ReactNode;
    error?: boolean;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    size?: 'small' | 'medium';
    fullWidth?: boolean;
    minDate?: Date;
    locale?: 'en' | 'ja';
    dateFormat?: 'locale' | 'iso';
    id?: string;
    name?: string;
    'aria-label'?: string;
    'aria-describedby'?: string;
};

/** 元のDateを変更せず、時刻部分を除いたローカル年月日を内部値にする。 */
const toInternalDate = (date: Date | null) => date === null ? null : dayjs(date).startOf('day');

/** Providerと日付形式を内部管理するcontrolledな日付入力。セクションのdraftはMUIに委ねる。 */
const CHDatePicker = ({
    value, onChange, label, helperText, error, required, disabled, readOnly,
    size = 'medium', fullWidth, minDate, locale = 'en', dateFormat = 'locale',
    id, name, autoFocus, onEditComplete, className, style, 'aria-label': ariaLabel, 'aria-describedby': describedBy,
}: CHDatePickerProps) => {
    const generatedId = useId();
    const [inputError, setInputError] = useState<DateValidationError>(null);
    // エラー表示などの再描画で内部値の参照を変えず、MUIの入力途中のセクションを保つ。
    const timestamp = value === null ? null : value.getTime();
    const internalValue = useMemo(() => toInternalDate(timestamp === null ? null : new Date(timestamp)), [timestamp]);
    const fieldRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const openRef = useRef(false);
    const completedRef = useRef(false);
    const latestRef = useRef(internalValue === null ? null : internalValue.toDate());
    const blurTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => { latestRef.current = internalValue === null ? null : internalValue.toDate(); }, [internalValue]);
    useEffect(() => () => clearTimeout(blurTimerRef.current), []);
    /** ポータル内のカレンダーも入力欄と同じ編集範囲として扱う。 */
    const containsFocus = (target: EventTarget | null) => target instanceof Node &&
        Boolean(fieldRef.current?.contains(target) || popupRef.current?.contains(target));
    /** キー確定後のblurを含め、同じ編集を二度通知しない。 */
    const complete = () => {
        if (completedRef.current || !onEditComplete) return;
        completedRef.current = true;
        onEditComplete(latestRef.current);
    };
    const focusHandlers = onEditComplete ? {
        onFocusCapture: (event: React.FocusEvent) => {
            clearTimeout(blurTimerRef.current);
            if (!containsFocus(event.relatedTarget) && !openRef.current) completedRef.current = false;
        },
        onBlurCapture: () => {
            clearTimeout(blurTimerRef.current);
            // カレンダーを閉じた後のフォーカス復帰を待って範囲外への移動を判定する。
            blurTimerRef.current = setTimeout(() => {
                if (!containsFocus(document.activeElement)) complete();
            }, 0);
        },
    } : {};
    const inputId = id || generatedId;
    const helper = typeof helperText === 'number' || typeof helperText === 'bigint' ? String(helperText) : helperText;
    const description = [describedBy, helper ? `${inputId}-helper-text` : undefined].filter(Boolean).join(' ') || undefined;
    const translation = locale === 'ja' ? jaJP : enUS;

    return <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale={locale}
        localeText={translation.components.MuiLocalizationProvider.defaultProps.localeText}>
        <DatePicker
            value={internalValue}
            onChange={date => {
                const next = date === null ? null : date.startOf('day').toDate();
                latestRef.current = next;
                completedRef.current = false;
                onChange(next);
            }}
            autoFocus={autoFocus}
            onOpen={() => { openRef.current = true; }}
            onClose={() => { openRef.current = false; }}
            onError={setInputError}
            label={label}
            minDate={minDate === undefined ? undefined : toInternalDate(minDate)!}
            format={dateFormat === 'iso' ? 'YYYY-MM-DD' : locale === 'ja' ? 'YYYY/MM/DD' : 'MM/DD/YYYY'}
            disabled={disabled}
            readOnly={readOnly}
            name={name}
            slotProps={{
                textField: {
                    ref: fieldRef, className, style, ...focusHandlers,
                    onKeyDownCapture: onEditComplete ? event => {
                        if (!openRef.current && (event.key === 'Enter' || event.key === 'Escape')) {
                            event.preventDefault();
                            event.stopPropagation();
                            complete();
                        }
                    } : undefined,
                    id: inputId, helperText: helper, error: Boolean(error || inputError),
                    required, size, fullWidth,
                    slotProps: { input: { 'aria-label': ariaLabel, 'aria-describedby': description } },
                },
                field: { clearable: true },
                desktopPaper: { ref: popupRef, ...focusHandlers },
                mobilePaper: { ref: popupRef, ...focusHandlers },
            }}
        />
    </LocalizationProvider>;
};

export default CHDatePicker;
