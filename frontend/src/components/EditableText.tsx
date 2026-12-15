import CHTypography, { type CHTypographyVariant, type CHTypographyElement } from "./CHTypography";
import { Input } from "@mui/material";
import { useEffect, useState, type FC } from "react";


type EditableTextProps = {
    value?: string,
    variant?: CHTypographyVariant,
    style?: React.CSSProperties,
    as?: CHTypographyElement,
    className?: string,
    onChange?: (value: string) => void,
};

/** ダブルクリックで編集し、Enter・Escape・blurで値を確定する文字表示。 */
const EditableText: FC<EditableTextProps> = ({ value, variant, style, as, className, onChange }) => {
    const [ isEditing, setIsEditing ] = useState(false);
    const [ text, setText ] = useState<string>(value || "");

    useEffect(() => {
        setText(value || "");
    }, [value]);

    const handleFinishEdit = () => {
        onChange?.(text.trim());
        setIsEditing(false);
    };
    const handleKeyDown = (event: React.KeyboardEvent) => {
        const cancelKeys = ["Escape", "Enter"];
        if (cancelKeys.includes(event.key)) handleFinishEdit();
    };

    const textNode = (
        <CHTypography
            style={style}
            variant={variant}
            as={as}
            onDoubleClick={() => setIsEditing(true)}
            className={className}
        >{text}</CHTypography>
    );
    const editNode = (
        <Input
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {handleKeyDown(e);}}
            onBlur={handleFinishEdit}
            className={className}
            style={style}
        />
    );

    return (
        <>
            {isEditing ? editNode : textNode}
        </>
    )
};

export default EditableText;