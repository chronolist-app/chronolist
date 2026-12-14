import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import { useId, useState } from "react";
import CHTextField, { type CHTextFieldProps } from "./CHTextField";

/** 表示切替を内部で管理する、単一行のパスワード入力属性。 */
export type CHPasswordFieldProps = Omit<CHTextFieldProps, "type" | "endAdornment" | "multiline" | "rows">;

/** 共通入力欄に、各インスタンスで独立したパスワードの表示切替を付ける。 */
const CHPasswordField = ({ label, disabled, id, ...props }: CHPasswordFieldProps) => {
    const [visible, setVisible] = useState(false);
    const generatedId = useId();
    const inputId = id || generatedId;
    // JSXなどのラベルは文字列化せず、操作名には既定の名称を使う。
    const passwordLabel = typeof label === "string" && label.trim() ? label : "パスワード";

    return <CHTextField
        {...props}
        id={inputId}
        label={label}
        disabled={disabled}
        type={visible ? "text" : "password"}
        endAdornment={
            <InputAdornment position="end">
                <IconButton
                    type="button"
                    disabled={disabled}
                    aria-label={`${passwordLabel}を${visible ? "非表示にする" : "表示する"}`}
                    aria-controls={inputId}
                    onClick={() => setVisible((shown) => !shown)}
                    onMouseDown={(event) => event.preventDefault()}
                    edge="end"
                >
                    {visible ? <VisibilityOff /> : <Visibility />}
                </IconButton>
            </InputAdornment>
        }
    />;
};

export default CHPasswordField;
