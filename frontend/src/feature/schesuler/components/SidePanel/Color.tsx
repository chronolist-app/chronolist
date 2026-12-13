import CHDropdown from "@/components/CHDropdown"
import { Stack } from "@mui/material"
import { useId, type FC } from "react"
import CHTypography from "@/components/CHTypography";
import { COLOR_OPTIONS } from "@/components/color-options";
import type { ColorId } from "@/utils/color-palette";

type ColorProps = {
    color: ColorId
    onChange: (color: ColorId) => void
}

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
                    options={COLOR_OPTIONS}
                    onChange={onChange}
                    value={color}
                    fullWidth
                />
            </Stack>
        </>
    );
};

export default Color;
