import type { FC } from "react";
import CHTypography from "@/components/CHTypography";

import type { Priority } from "@/feature/todolist/types/statics";
import { convertPriorityToDisplayText } from "@/feature/todolist/utils/to-display-text";

/**
 * 優先度の種別を日本語テキストに変換して表示するコンポーネント。
 */
const PriorityDisplayText: FC<{ priority: Priority }> = ({ priority }) => {
    return (
        <CHTypography as="span" variant="inherit">
            {convertPriorityToDisplayText(priority)}
        </CHTypography>
    );
};

export default PriorityDisplayText;
