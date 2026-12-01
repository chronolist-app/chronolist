import Title from "./task-detail-display-components/title"
import IsCompleted from "./task-detail-display-components/is-completed"
import Priority from "./task-detail-display-components/priority"
import Due from "./task-detail-display-components/due"
import Memo from "./task-detail-display-components/memo"
import { Stack } from "@mui/material"


const TASK_DETAIL_DISPLAY_ID = "task-detail-display"
const TaskDetailDisplay = () => {
    return (
        <Stack id={TASK_DETAIL_DISPLAY_ID} sx={{ flex: 1, minHeight: 0, minWidth: 0, border: 1, borderColor: "text.primary", overflow: "auto", "& > *": { flexShrink: 0 } }}>
            <Title />
            <Stack direction={"row"} justifyContent={"space-evenly"} sx={{ padding: 1 }}>
              <IsCompleted />
              <Priority />
            </Stack>
            <Due />
            <Memo />
        </Stack>
    )
}

export default TaskDetailDisplay;
