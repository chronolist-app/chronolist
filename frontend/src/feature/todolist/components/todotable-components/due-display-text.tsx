import type { FC } from "react";
import { Stack } from "@mui/material";
import CHTypography from "@/components/CHTypography";

import type { DueDisplayTextProps } from "@/feature/todolist/types/props";

/**
 * 期限表示用のテキストを描画するコンポーネント。
 * 期限種別に応じて日時、日付、プレースホルダーを出し分ける。
 */
const DueDisplayText: FC<DueDisplayTextProps> = ({
    dueKind,
    dueDate,
    dueTime,
}) => {
    return (
        <Stack alignItems="center">
            {dueKind === "NONE" && <CHTypography as="span" variant="inherit">--:--</CHTypography>}
            <div>{dueDate && <CHTypography as="span" variant="inherit">{dueDate}</CHTypography>}</div>
            <div>{dueTime && <CHTypography as="span" variant="inherit">{dueTime}</CHTypography>}</div>
        </Stack>
    );
};

export default DueDisplayText;
