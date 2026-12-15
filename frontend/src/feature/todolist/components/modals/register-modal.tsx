import { useContext, useId, useState, type FC } from "react";
import classNames from "classnames";

import { DueDate, DueTime } from "@/feature/todolist/entity/due-entities";
import { DueKindEnum, type DueKind, type Priority, PriorityEnum } from "@/feature/todolist/types/statics";
import { ChronolistModal } from "@/components/modal";
import { type ToDoTask } from "@/feature/todolist/types/todotask"; 
import { SelectedToDoTaskContext } from "../selected-todotask-context";
import AllToDoTasksContext from "../all-todotasks-context";
import { resiterTask } from "@/feature/todolist/api/register-api";
import CHDropdown from "@/components/CHDropdown";
import { convertDueKindToDisplayText, convertPriorityToDisplayText } from "../../utils/to-display-text";
import CHTextField from "@/components/CHTextField";
import CHTypography from "@/components/CHTypography";
import CHDatePicker from "@/components/CHDatePicker";
import { pickerValueToDueDate } from "../../utils/due-date-picker";
import CHDateTimePicker from "@/components/CHDateTimePicker";
import { dueDateTimeToPickerValue, pickerValueToDueDateTime } from "../../utils/due-datetime-picker";

/** ToDo登録フォームと、期日・優先度の独立ラベルを表示する。 */
const RegisterModal: FC<{show: boolean, setShow: (show: boolean) => void}> = ({show, setShow}) => {

    const DEFAULT_DUE_KIND = DueKindEnum.NONE;
    const DEFAULT_PRIORITY = PriorityEnum.HIGH;

    const { set: setSelectedTaskId } = useContext(SelectedToDoTaskContext);
    const { tasks, setTasks } = useContext(AllToDoTasksContext);

    const [ title, setTitle ] = useState<string>("");
    const [ dueKind, setDueKind ] = useState<DueKind>(DEFAULT_DUE_KIND);
    const [ dueDate, setDueDate ] = useState<Date | null>(() => dueDateTimeToPickerValue(new DueDate(), new DueTime()));
    const [ dueTime, setDueTime ] = useState(() => new DueTime());
    const [ priority, setPriority ] = useState<Priority>(DEFAULT_PRIORITY);

    const handleRegister = async () => {
        if (dueKind === DueKindEnum.DATED && dueDate !== null && !Number.isFinite(dueDate.getTime())) return;
        if (dueKind === DueKindEnum.DATETIME && (dueDate === null || !Number.isFinite(dueDate.getTime()))) return;
        const datetime = dueKind === DueKindEnum.DATETIME && dueDate !== null ? pickerValueToDueDateTime(dueDate) : null;
        const tempId = -1 * Date.now();
        const newTask: ToDoTask = {
            id: tempId,
            title: title,
            dueKind: dueKind,
            dueDate: datetime?.dueDate ?? (dueKind === DueKindEnum.DATED ? pickerValueToDueDate(dueDate) : null),
            dueTime: datetime?.dueTime ?? null,
            priority: priority,
            isCompleted: false,
        };
        setTasks([...tasks, newTask]);
        setSelectedTaskId?.(tempId);
        setShow(false);
        const newId = await resiterTask(newTask);
        setTasks([...tasks.filter(task => task.id !== tempId), {...newTask, id: newId}]);
        setSelectedTaskId?.(newId);
    };

    const formId = useId();

    return (
        <ChronolistModal
            title="新規作成"
            isOpen={show}
            acceptButtonlabel="登録"
            onAccept={handleRegister}
            cancelButtonlabel="キャンセル"
            onCancel={() => setShow(false)}
            onClose={() => setShow(false)}
        >
            <div className={classNames("d-flex", "flex-column")}>
                <CHTextField label="タスク名" type="text" id={`title-${formId}`} value={title} onChange={(e) => setTitle(e.target.value.trim())}/>

                <label id={`kind-${formId}-label`}><CHTypography as="span" variant="inherit">期日</CHTypography></label>
                <CHDropdown<DueKind>
                    options={Object.values(DueKindEnum).map(value => ({ value, label: convertDueKindToDisplayText(value) }))}
                    onChange={setDueKind}
                    id={`kind-${formId}`}
                    aria-labelledby={`kind-${formId}-label`}
                    value={dueKind}
                />

                {dueKind === DueKindEnum.DATED && <CHDatePicker
                    id={`date-${formId}`} aria-label="期日の日付" value={dueDate} onChange={value => {
                        setDueDate(value !== null && Number.isFinite(value.getTime())
                            ? dueDateTimeToPickerValue(new DueDate(value), dueTime) : value);
                    }} />}
                {dueKind === DueKindEnum.DATETIME && <CHDateTimePicker
                    id={`datetime-${formId}`} aria-label="期日の日時" value={dueDate} onChange={value => {
                        setDueDate(value);
                        if (value !== null && Number.isFinite(value.getTime())) setDueTime(pickerValueToDueDateTime(value).dueTime);
                    }} />}

                <label id={`priority-${formId}-label`}><CHTypography as="span" variant="inherit">優先度</CHTypography></label>
                <CHDropdown<Priority>
                    options={Object.values(PriorityEnum).map(value => ({ value, label: convertPriorityToDisplayText(value) }))}
                    onChange={setPriority}
                    id={`priority-${formId}`}
                    aria-labelledby={`priority-${formId}-label`}
                    value={priority}
                />
            </div>
        </ChronolistModal>
    )
}

export default RegisterModal;
