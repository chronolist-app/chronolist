import CHTypography, { type CHTypographyVariant, type CHTypographyElement } from "./CHTypography";
import { Input } from "@mui/material";
import { useEffect, useState, type FC } from "react";


type EditableNumberTextProps = {
    value?: number,
    style?: React.CSSProperties,
    onChange?: (value: number) => void,
    as?: CHTypographyElement,
    className?: string,
    variant?: CHTypographyVariant,
};

/** ダブルクリックで編集し、Enter・Escape・blurで値を確定する文字表示。 */
const EditableNumberText: FC<EditableNumberTextProps> = ({ value, onChange, style, as, className, variant }) => {
    
    const [ isEditing, setIsEditing ] = useState(false);
    const [ number, setNumber ] = useState<number>(value || 0);

    useEffect(() => {
        setNumber(value || 0);
    }, [value]);

    const handleFinishEdit = () => {
        onChange?.(number);
        setIsEditing(false);
    };
    const handleKeyDown = (event: React.KeyboardEvent) => {
        const cancelKeys = ["Escape", "Enter"];
        if (cancelKeys.includes(event.key)) handleFinishEdit();
    };

    const textNode = (
        <CHTypography
            variant={variant}
            as={as}
            onDoubleClick={() => setIsEditing(true)}
            className={className}
            style={style}
        >{number}</CHTypography>
    );
    const editNode = (
        <Input
            value={number}
            autoFocus
            type="number"
            onChange={(e) => setNumber(Number(e.target.value))}
            onKeyDown={(e) => {handleKeyDown(e);}}
            onBlur={handleFinishEdit}
            className={className}
            style={style}
        />
    );

    return isEditing ? editNode : textNode;
};

export default EditableNumberText;