import { useContext } from "react"
import classNames from "classnames";

import { SelectedToDoTaskContext } from "../selected-todotask-context"
import CheckBox from "@/components/checkbox";
import AllToDoTasksContext from "../all-todotasks-context";
import { updateStatus } from "../../api/update-api";
import CHTypography from "@/components/CHTypography";


const TASK_DETAIL_DISPLAY_IS_COMPLETED_CLASS_NAME_TAG = "task-detail-display-is-completed";
const TASK_DETAIL_DISPLAY_IS_COMPLETED_CLASS_NAMES = classNames(
    TASK_DETAIL_DISPLAY_IS_COMPLETED_CLASS_NAME_TAG,
    "mx-1",
    "d-flex", "align-items-center", "justify-content-center",
);

/** 完了状態の独立ラベルとチェック操作を表示する。 */
const IsCompleted = () => {

    const { id: selectedTaskId, } = useContext(SelectedToDoTaskContext);
    const { tasks, updateTask } = useContext(AllToDoTasksContext);
    const selectedTask = tasks.find(task => task.id === selectedTaskId);

    const handleCheckboxChange = (checked: boolean) => {
        if (!selectedTask) return;
        updateTask({...selectedTask, isCompleted: checked}, false);
        updateStatus(selectedTask.id, checked);
    }

    return (
        <div className={TASK_DETAIL_DISPLAY_IS_COMPLETED_CLASS_NAMES}>
            <label htmlFor="isCompleted"><CHTypography as="span" variant="inherit">完了</CHTypography></label>
            <CheckBox defaultChecked={selectedTask && selectedTask.isCompleted} onChange={handleCheckboxChange} />  
        </div>
    )
}

export default IsCompleted;
