import Checkbox from "@mui/material/Checkbox";
import Box from "@mui/material/Box";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";

/** 標準input属性と共通表示設定。classNameとstyleは外側に適用する。 */
type CheckboxAttributes = Omit<InputHTMLAttributes<HTMLInputElement>,
    "checked" | "defaultChecked" | "onChange" | "type" | "size" | "color" | "children"> & {
    label?: ReactNode;
    size?: "small" | "medium";
};

/** 制御型はcheckedと通知先を必須とし、非制御型のdefaultCheckedは初期値に限る。選択色はprimary固定。 */
export type CHCheckboxProps = CheckboxAttributes & ({
    checked: boolean;
    onChange: (checked: boolean) => void;
    defaultChecked?: never;
} | {
    checked?: never;
    defaultChecked?: boolean;
    onChange?: (checked: boolean) => void;
});

/** 標準inputの操作とラベルを提供し、操作時だけbooleanの選択状態を通知する。 */
const CHCheckbox = ({ checked, defaultChecked, onChange, label, size = "medium", disabled, required,
    id, className, style, ...inputAttributes }: CHCheckboxProps) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    return <Box component="span" className={className} style={style}
        sx={{ display: "inline-flex", alignItems: "center", flexShrink: 0, minWidth: 0, maxWidth: "100%", verticalAlign: "middle" }}>
        <Checkbox checked={checked} defaultChecked={defaultChecked} disabled={disabled} required={required}
            size={size} color="primary" onChange={event => { if (!disabled) onChange?.(event.target.checked); }}
            slotProps={{ input: { ...inputAttributes, id: inputId } }}
            sx={{ flexShrink: 0, "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 } }} />
        {label != null && <Box component="label" htmlFor={inputId}
            sx={{ minWidth: 0, overflowWrap: "anywhere", color: disabled ? "text.disabled" : "text.primary", cursor: disabled ? "default" : "pointer" }}>{label}</Box>}
    </Box>;
};

export default CHCheckbox;
