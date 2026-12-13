import CHDropdown from "@/components/CHDropdown"
import { Stack } from "@mui/material"
import { useId, type FC } from "react"
import CHTypography from "@/components/CHTypography";

type ColorProps = {
    color: string
    onChange: (color: string) => void
}

// 色の候補
// 将来的にはアプリケーション共通の候補を実装してそれを使用する
const colors: string[] = [
    "RED",
    "ORANGE",
    "YELLOW",
    "GREEN",
    "BLUE",
    "INDIGO",
    "VIOLET",
]

/** 色の独立ラベルと候補の選択操作を表示する。 */
const Color: FC<ColorProps> = ({ color, onChange }) => {
    const colorId = useId();
    return (
        <>
            <Stack direction={"column"}>
                <label id={`${colorId}-label`}><CHTypography as="span" variant="inherit">カラー</CHTypography></label>
                <CHDropdown
                    id={colorId}
                    aria-labelledby={`${colorId}-label`}
                    options={colors.map(value => ({ value, label: value }))}
                    onChange={onChange}
                    value={colors.includes(color) ? color : colors[0]}
                    fullWidth
                />
            </Stack>
        </>
    );
};

export default Color;
