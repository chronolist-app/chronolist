import CHTypography, { type CHTypographyVariant, type CHTypographyElement } from "./CHTypography";
import { Input } from "@mui/material";
import { useCallback, useEffect, useState, type FC } from "react";
import { fromDateString, toDateString } from "@/utils/date";


type EditableDateTextProps = {
    value?: Date,
    minDate?: Date,
    variant?: CHTypographyVariant
    style?: React.CSSProperties
    as?: CHTypographyElement,
    className?: string,
    onChange?: (value: Date) => void
};

/**
 * ダブルクリックで編集可能な日付を表示するコンポーネント
 */
const EditableDateText: FC<EditableDateTextProps> = ({ value, minDate, variant, style, as, className, onChange }) => {
    const [ isEditing, setIsEditing ] = useState(false);
    const [ date, setDate ] = useState<Date>(value || new Date());

    // 外部から与えられた値が変更されたときも、内部の状態を更新
    useEffect(() => {
        setDate(value || new Date());
    }, [value]);

    const handleOnChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const result = e.target.value.trim();
        setDate(fromDateString(result));
    }, [setDate]);

    // 入力が確定されたときの処理
    const handleFinishEdit = useCallback(() => {
        if (Number.isNaN(date.getTime()) || (minDate && date < minDate)) {
            setDate(value || new Date());
        } else {
            onChange?.(date);
        }
        setIsEditing(false);
    }, [date, minDate, onChange, value]);

    // 指定のキーが押されたときの処理
    // Enter か Esc が押されたら入力を確定
    const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
        const cancelKeys = ["Escape", "Enter"];
        if (cancelKeys.includes(event.key)) handleFinishEdit();
    }, [handleFinishEdit]);

    const textNode = (
        <CHTypography
            style={style}
            variant={variant}
            as={as}
            onDoubleClick={() => setIsEditing(true)}
            className={className}
        >{date.toLocaleDateString()}</CHTypography>
    );
    const editNode = (
        <Input
            value={toDateString(date)}
            slotProps={{ input: { min: minDate ? toDateString(minDate) : undefined } }}
            autoFocus
            type={"date"}
            onChange={handleOnChange}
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
    );
};

export default EditableDateText;
