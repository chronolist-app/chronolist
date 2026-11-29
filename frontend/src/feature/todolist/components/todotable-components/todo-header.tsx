import classNames from "classnames";
import CHTypography from "@/components/CHTypography";

import { ToDoLabelCellClassName } from "@/feature/todolist/statics/todolabel-statics";
import { ToDoHeaderDisplayTexts } from "@/feature/todolist/statics/todoheader-statics";
import type { FC } from "react";

/**
 * ToDoリストのテーブルヘッダーを表示するコンポーネント。
 */
const ToDoHeader: FC = () => {
    return (
        <div className={classNames("d-flex")}>
            <div className={classNames(ToDoLabelCellClassName.checkbox, "p-2", "border")}>
                <CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.checkbox}</CHTypography>
            </div>
            <div className={classNames(ToDoLabelCellClassName.title, "p-2", "border")}>
                <CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.title}</CHTypography>
            </div>
            <div className={classNames(ToDoLabelCellClassName.priority, "p-2", "border")}>
                <CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.priority}</CHTypography>
            </div>
            <div className={classNames(ToDoLabelCellClassName.due, "p-2", "border")}>
                <CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.due}</CHTypography>
            </div>
        </div>
    );
};

export default ToDoHeader;
