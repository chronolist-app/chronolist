import { type FC, useContext, useCallback } from "react";
import { TableCell, TableRow } from "@mui/material";
import CHTypography from "@/components/CHTypography";

import type { ToDoRowProps } from "@/feature/todolist/types/props";
import { ToDoLabelCellClassName } from "@/feature/todolist/statics/todolabel-statics";
import CHCheckbox from "@/components/CHCheckbox";
import PriorityDisplayText from "./priority-display-text";
import { updateStatus } from "@/feature/todolist/api/update-api";
import DueDisplayText from "./due-display-text";
import { SelectedToDoTaskContext } from "../selected-todotask-context";
import AllToDoTasksContext from "../all-todotasks-context";

/**
 * ToDoリストの1行を表示するコンポーネント。
 * チェックボックス操作で完了状態を切り替える。
 */
const ToDoRow: FC<ToDoRowProps> = ({ toDoTask }) => {
    const { updateTask } = useContext(AllToDoTasksContext);

    /**
     * チェックボックスの変更に合わせてタスク情報を更新する
     * @param checked チェック状態
     */
    const handleCheckboxChange = (checked: boolean) => {
        updateTask({ ...toDoTask, isCompleted: checked }, false);
        updateStatus(toDoTask.id, checked);
    };

    const { id: selectedTaskId, set } = useContext(SelectedToDoTaskContext);

    /**
     * 行がクリックされた際に選択中のタスクを更新する。
     */
    const handleLabelClick = useCallback(() => {
        if (!set) throw new Error("[chronolist]function 'set' is undefined.");
        set(toDoTask.id);
    }, [set, toDoTask.id]);

    return (
        <TableRow className="todolabel" selected={toDoTask.id === selectedTaskId} aria-selected={toDoTask.id === selectedTaskId} onClick={handleLabelClick}>
            <TableCell className={ToDoLabelCellClassName.checkbox} align="center">
                <CHCheckbox
                    checked={toDoTask.isCompleted}
                    onChange={handleCheckboxChange}
                    aria-label={`${toDoTask.title}の完了`}
                />
            </TableCell>
            <TableCell className={ToDoLabelCellClassName.title} sx={{ overflowWrap: "anywhere", textDecoration: toDoTask.isCompleted ? "line-through" : "none" }}>
                <CHTypography as="span" variant="inherit">{toDoTask.title}</CHTypography>
            </TableCell>
            <TableCell className={ToDoLabelCellClassName.priority} sx={{ textDecoration: toDoTask.isCompleted ? "line-through" : "none" }}>
                <PriorityDisplayText priority={toDoTask.priority} />
            </TableCell>
            <TableCell className={ToDoLabelCellClassName.due} sx={{ textDecoration: toDoTask.isCompleted ? "line-through" : "none" }}>
                <DueDisplayText
                    dueKind={toDoTask.dueKind}
                    dueDate={toDoTask.dueDate?.toDisplayString() || null}
                    dueTime={toDoTask.dueTime?.toString() || null}
                />
            </TableCell>
        </TableRow>
    );
};

export default ToDoRow;
