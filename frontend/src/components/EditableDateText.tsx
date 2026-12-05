import CHTypography, { type CHTypographyVariant, type CHTypographyElement } from "./CHTypography";
import CHDatePicker from "./CHDatePicker";
import { useCallback, useEffect, useState, type FC } from "react";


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
    const [ date, setDate ] = useState<Date | null>(value || new Date());

    // 外部から与えられた値が変更されたときも、内部の状態を更新
    useEffect(() => {
        setDate(value || new Date());
    }, [value]);

    // 入力が確定されたときの処理
    const handleFinishEdit = useCallback((next: Date | null) => {
        if (next === null || Number.isNaN(next.getTime()) || (minDate && next < minDate)) {
            setDate(value || new Date());
        } else {
            onChange?.(next);
        }
        setIsEditing(false);
    }, [minDate, onChange, value]);

    const textNode = (
        <CHTypography
            style={style}
            variant={variant}
            as={as}
            onDoubleClick={() => setIsEditing(true)}
            className={className}
        >{date?.toLocaleDateString()}</CHTypography>
    );
    const editNode = (
        <CHDatePicker
            value={date}
            minDate={minDate}
            autoFocus
            onChange={setDate}
            onEditComplete={handleFinishEdit}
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
