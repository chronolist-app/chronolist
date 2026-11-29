import { useContext } from "react"

import { SelectedToDoTaskContext } from "../selected-todotask-context"
import AllToDoTasksContext from "../all-todotasks-context";
import CommonTaskDetailDisplayClassNames from "./common-class-names";
import classNames from "classnames";
import CHTypography from "@/components/CHTypography";


// タイトル要素の固有クラス名
const TASK_DETAIL_DISPLAY_TITLE_CLASS_TAG = "task-detail-display-title";
const TASK_DETAIL_DISPLAY_TITLE_CLASS_NAMES = classNames(
    TASK_DETAIL_DISPLAY_TITLE_CLASS_TAG,
    CommonTaskDetailDisplayClassNames,
    "text-center", 
)

/** 選択中のタスク名を親の書式で表示する。 */
const Title = () => {
    const { id } = useContext(SelectedToDoTaskContext);
    const selectedTask = useContext(AllToDoTasksContext).tasks.find(task => task.id === id);

    return (
        <div className={TASK_DETAIL_DISPLAY_TITLE_CLASS_NAMES}>
            {selectedTask && <CHTypography as="span" variant="inherit">{selectedTask.title}</CHTypography>}
        </div>
    );
}

export default Title;
