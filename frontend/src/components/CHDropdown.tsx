import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import OutlinedInput from "@mui/material/OutlinedInput";
import FormHelperText from "@mui/material/FormHelperText";
import { useId, type ReactNode, type HTMLAttributes, type FocusEvent, type KeyboardEvent } from "react";

/** 保存する非空の値と表示内容を組にした単一選択肢。valueは選択肢内で一意にする。 */
export type CHDropdownOption<T extends string> = { value: T; label: ReactNode };

/** 親が選択値を管理する単一選択欄の表示属性と共通表示設定。 */
export type CHDropdownProps<T extends string> = Omit<HTMLAttributes<HTMLDivElement>,
    "defaultValue" | "onChange" | "children" | "aria-invalid"> & {
    options: readonly CHDropdownOption<T>[];
    value: NoInfer<T> | "";
    onChange: (value: NoInfer<T>) => void;
    name?: string;
    required?: boolean;
    disabled?: boolean;
    label?: ReactNode;
    helperText?: ReactNode;
    error?: boolean;
    size?: "small" | "medium";
    fullWidth?: boolean;
};

/** MUIの単一選択操作を持ち、存在する選択肢の値だけを通知する。 */
const CHDropdown = <T extends string,>({
    options, value, onChange, label, helperText, error = false, size = "medium", fullWidth,
    id, name, required, disabled, className, style, "aria-describedby": describedBy,
    "aria-labelledby": labelledBy, onBlur, onFocus, onKeyDown, ...displayAttributes
}: CHDropdownProps<T>) => {
    const generatedId = useId();
    const selectId = id || generatedId;
    const helper = typeof helperText === "number" || typeof helperText === "bigint" ? String(helperText) : helperText;
    const description = [describedBy, helper ? `${selectId}-helper-text` : undefined].filter(Boolean).join(" ") || undefined;
    const selectedValue = options.some(option => option.value !== "" && option.value === value) ? value : "";

    return <FormControl error={error} required={required} disabled={disabled} size={size} fullWidth={fullWidth}
        className={className} style={{ minWidth: 0, ...style }}>
        {label != null && <InputLabel id={`${selectId}-label`} shrink>{label}</InputLabel>}
        <Select value={selectedValue} id={selectId} name={name} required={required} disabled={disabled}
            labelId={label != null ? `${selectId}-label` : labelledBy}
            input={<OutlinedInput label={label} notched={label != null} />}
            inputProps={{
                // SelectInputが可視divから通知するイベントを公開型へ合わせる。
                onBlur: event => onBlur?.(event as unknown as FocusEvent<HTMLDivElement>),
                onFocus: event => onFocus?.(event as unknown as FocusEvent<HTMLDivElement>),
                onKeyDown: event => onKeyDown?.(event as unknown as KeyboardEvent<HTMLDivElement>),
            }}
            SelectDisplayProps={{ ...displayAttributes, "aria-invalid": error, "aria-describedby": description }}
            onChange={event => {
                const option = options.find(option => option.value !== "" && option.value === event.target.value);
                if (!disabled && option) onChange(option.value);
            }}>
            {options.filter(option => option.value !== "").map(option => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
        </Select>
        {helper && <FormHelperText id={`${selectId}-helper-text`} style={{ overflowWrap: "anywhere" }}>{helper}</FormHelperText>}
    </FormControl>;
};

export default CHDropdown;
