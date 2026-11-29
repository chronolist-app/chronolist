import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import NativeSelect from "@mui/material/NativeSelect";
import OutlinedInput from "@mui/material/OutlinedInput";
import FormHelperText from "@mui/material/FormHelperText";
import { useId, type ReactNode, type SelectHTMLAttributes } from "react";

/** 保存する非空の値と表示文言を組にした単一選択肢。valueは選択肢内で一意にする。 */
export type CHDropdownOption<T extends string> = { value: T; label: string };

/** 親が選択値を管理する単一選択欄の標準属性と共通表示設定。 */
export type CHDropdownProps<T extends string> = Omit<SelectHTMLAttributes<HTMLSelectElement>,
    "value" | "defaultValue" | "onChange" | "size" | "multiple" | "children" | "aria-invalid"> & {
    options: readonly CHDropdownOption<T>[];
    value: NoInfer<T> | "";
    onChange: (value: NoInfer<T>) => void;
    label?: ReactNode;
    helperText?: ReactNode;
    error?: boolean;
    size?: "small" | "medium";
    fullWidth?: boolean;
};

/** MUIの外観とnative selectの操作を持ち、存在する選択肢の値だけを通知する。 */
const CHDropdown = <T extends string,>({
    options, value, onChange, label, helperText, error = false, size = "medium", fullWidth,
    id, name, required, disabled, className, style, "aria-describedby": describedBy, ...selectAttributes
}: CHDropdownProps<T>) => {
    const generatedId = useId();
    const selectId = id || generatedId;
    const helper = typeof helperText === "number" || typeof helperText === "bigint" ? String(helperText) : helperText;
    const description = [describedBy, helper ? `${selectId}-helper-text` : undefined].filter(Boolean).join(" ") || undefined;
    const selectedValue = options.some(option => option.value !== "" && option.value === value) ? value : "";

    return <FormControl error={error} required={required} disabled={disabled} size={size} fullWidth={fullWidth}
        className={className} style={{ minWidth: 0, ...style }}>
        {label != null && <InputLabel htmlFor={selectId} shrink>{label}</InputLabel>}
        <NativeSelect value={selectedValue} input={<OutlinedInput label={label} notched={label != null} />}
            inputProps={{ ...selectAttributes, id: selectId, name, required, disabled,
                "aria-invalid": error, "aria-describedby": description,
                onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                    const option = options.find(option => option.value !== "" && option.value === event.target.value);
                    if (!disabled && option) onChange(option.value);
                } }}>
            <option value="" disabled hidden />
            {options.filter(option => option.value !== "").map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect>
        {helper && <FormHelperText id={`${selectId}-helper-text`} style={{ overflowWrap: "anywhere" }}>{helper}</FormHelperText>}
    </FormControl>;
};

export default CHDropdown;
