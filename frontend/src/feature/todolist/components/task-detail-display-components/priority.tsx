import { useContext } from "react"
import classNames from "classnames";

import { SelectedToDoTaskContext } from "../selected-todotask-context"
import CHDropdown from "@/components/CHDropdown";
import { PriorityEnum, type Priority as Priority_ } from "@/feature/todolist/types/statics";
import { convertPriorityToDisplayText } from "../../utils/to-display-text";
import AllToDoTasksContext from "../all-todotasks-context";
import CHTypography from "@/components/CHTypography";

// 優先度要素の固有クラス名
const TASK_DETAIL_DISPLAY_PRIORITY_CLASS_NAME_TAG = "task-detail-display-priority";
// 優先度要素が持つクラス群
const TASK_DETAIL_DISPLAY_PRIORITY_CLASS_NAMES = classNames(
    TASK_DETAIL_DISPLAY_PRIORITY_CLASS_NAME_TAG,
    "mx-1",
    "d-flex",
    "align-items-center",
);

/** 優先度の独立ラベルと選択操作を表示する。 */
const Priority = () => {
    const { id } = useContext(SelectedToDoTaskContext);
    const { tasks, updateTask } = useContext(AllToDoTasksContext);
    const selectedTask = tasks.find(task => task.id === id);

    const handleSelect = (value: Priority_) => {
        if (!selectedTask) return;
        updateTask({...selectedTask, priority: value}, true);
    };

    return (
        <div className={TASK_DETAIL_DISPLAY_PRIORITY_CLASS_NAMES}>
            <label id="priority-label"><CHTypography as="span" variant="inherit">優先度</CHTypography></label>
            <CHDropdown<Priority_>
                id="priority"
                aria-labelledby="priority-label"
                style={{ minWidth: 80 }}
                options={Object.values(PriorityEnum).map(priority => ({ value: priority, label: convertPriorityToDisplayText(priority) }))}
                onChange={handleSelect}
                value={selectedTask?.priority ?? ""}
                disabled={!selectedTask}
            />
        </div>
    )
}

export default Priority;
