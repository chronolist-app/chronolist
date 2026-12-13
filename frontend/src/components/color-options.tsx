import { Box, Stack } from "@mui/material";
import type { CHDropdownOption } from "./CHDropdown";
import { COLOR_PALETTE, toHtmlColor, type ColorId } from "@/utils/color-palette";

/** 共通パレットの色見本と色IDを候補・選択表示の両方に使用する。 */
export const COLOR_OPTIONS: readonly CHDropdownOption<ColorId>[] = (Object.keys(COLOR_PALETTE) as ColorId[]).map(colorId => ({
    value: colorId,
    label: <Stack component="span" direction="row" alignItems="center" spacing={1}>
        <Box component="span" aria-hidden="true" sx={{
            width: 16, height: 16, flexShrink: 0, border: "1px solid", borderColor: "divider",
            backgroundColor: toHtmlColor(colorId),
        }} />
        <span>{colorId}</span>
    </Stack>,
}));
