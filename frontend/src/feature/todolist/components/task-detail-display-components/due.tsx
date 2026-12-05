import classNames from "classnames";
import { useContext, useId, useLayoutEffect, useRef, useState } from "react";

import { SelectedToDoTaskContext } from "../selected-todotask-context";
import AllToDoTasksContext from "../all-todotasks-context";
import { type DueKind, DueKindEnum } from "@/feature/todolist/types/statics";
import { DueDate, DueTime } from "@/feature/todolist/entity/due-entities";
import { convertDueKindToDisplayText } from "@/feature/todolist/utils/to-display-text";
import CHDropdown from "@/components/CHDropdown";
import CommonTaskDetailDisplayClassNames from "./common-class-names";
import CHTypography from "@/components/CHTypography";
import CHDatePicker from "@/components/CHDatePicker";
import { dueDateToPickerValue, pickerValueToDueDate } from "../../utils/due-date-picker";

/** タスクごとのdraftを保ち、外部の期日変更だけを同期する。 */
const DatedInput = ({ value, onSave, onDraftChange }: {
    value: DueDate | null,
    onSave: (value: DueDate) => void,
    onDraftChange: (value: Date | null) => void,
}) => {
    const external = value?.toString() ?? null;
    const [previous, setPrevious] = useState(external);
    const [draft, setDraft] = useState(() => dueDateToPickerValue(value));
    const sentDate = useRef(external);
    if (previous !== external) {
        setPrevious(external);
        setDraft(dueDateToPickerValue(value));
        sentDate.current = external;
    }
    const save = (next: Date | null) => {
        if (next !== null && !Number.isFinite(next.getTime())) return;
        const dueDate = pickerValueToDueDate(next);
        setDraft(dueDateToPickerValue(dueDate));
        if (dueDate.toString() === sentDate.current) return;
        // 親の再描画を待たずに、選択確定と後続blurの同値要求を止める。
        sentDate.current = dueDate.toString();
        onSave(dueDate);
    };
    return <CHDatePicker aria-label="期日の日付" value={draft} className="m-1"
        onChange={next => { setDraft(next); onDraftChange(next); }}
        onEditComplete={save} onSelectionConfirm={save} />;
};


// 期日要素固有のクラス名
const TASK_DETAIL_DISPLAY_DUE_CLASS_TAG = "task-detail-display-due";
// 期日要素が持つクラス群
const TASK_DETAIL_DISPLAY_DUE_CLASS_NAMES = classNames(
    TASK_DETAIL_DISPLAY_DUE_CLASS_TAG, 
    CommonTaskDetailDisplayClassNames,
    "d-flex", "flex-column",
);

/** 期日の独立ラベルと既存の種類・日時入力を表示する。 */
const Due = () => {
    const dueKindId = useId();
    const { id: selectedTaskId } = useContext(SelectedToDoTaskContext);
    const { tasks, updateTask } = useContext(AllToDoTasksContext);
    const selectedTask = tasks.find(task => task.id === selectedTaskId);
    const activeTask = useRef(selectedTask);
    const pendingDraft = useRef<{ taskId: number, value: Date | null, baseDate: string | null } | null>(null);
    // 遅延した編集確定は、コミット済みの最新タスクと種別で判断する。
    useLayoutEffect(() => {
        const pending = pendingDraft.current;
        if (pending && pending.taskId !== selectedTaskId) {
            // 切替後の最新一覧から元タスクを取得し、有効な編集だけを一度確定する。
            pendingDraft.current = null;
            const previousTask = tasks.find(task => task.id === pending.taskId);
            if (previousTask?.dueKind === DueKindEnum.DATED && pending.value !== null
                && Number.isFinite(pending.value.getTime())
                && (previousTask.dueDate?.toString() ?? null) === pending.baseDate) {
                const dueDate = pickerValueToDueDate(pending.value);
                if (dueDate.toString() !== previousTask.dueDate?.toString()) {
                    updateTask({ ...previousTask, dueDate }, true);
                }
            }
        }
        activeTask.current = selectedTask;
    });

    const handleSelect = (dueKind: DueKind) => {
        if (!selectedTask) return;
        activeTask.current = undefined;
        pendingDraft.current = null;
        switch (dueKind) {
            case DueKindEnum.NONE:
                updateTask({...selectedTask, dueKind, dueDate: null, dueTime: null}, true);
                return;
            case DueKindEnum.DATED:
                updateTask({...selectedTask, dueKind, dueDate: new DueDate(), dueTime: null}, true);
                return;
            case DueKindEnum.DATETIME:
                updateTask({...selectedTask, dueKind, dueDate: new DueDate(), dueTime: new DueTime()}, true);
                return;
        }
    };

    const handleDateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!selectedTask) return;
        updateTask({...selectedTask, dueDate: new DueDate(event.target.value)}, true);
    };

    const handleTimeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!selectedTask) return;
        updateTask({...selectedTask, dueTime: new DueTime(event.target.value)}, true);
    };

    return (
        <div className={TASK_DETAIL_DISPLAY_DUE_CLASS_NAMES} >
            <label htmlFor={dueKindId}><CHTypography as="span" variant="inherit">期日</CHTypography></label>
            <CHDropdown<DueKind>
                id={dueKindId}
                options={Object.values(DueKindEnum).map(value => ({ value, label: convertDueKindToDisplayText(value) }))}
                onChange={handleSelect}
                value={selectedTask?.dueKind ?? DueKindEnum.NONE}
            />
            {selectedTask?.dueKind === DueKindEnum.DATED && <DatedInput
                key={selectedTask.id} value={selectedTask.dueDate}
                onDraftChange={value => {
                    pendingDraft.current = { taskId: selectedTask.id, value, baseDate: selectedTask.dueDate?.toString() ?? null };
                }}
                onSave={dueDate => {
                    const current = activeTask.current;
                    if (current?.id !== selectedTask.id || current.dueKind !== DueKindEnum.DATED) return;
                    pendingDraft.current = null;
                    updateTask({ ...current, dueDate }, true);
                }} />}
            <input
                type="date"
                defaultValue={selectedTask && selectedTask.dueDate ? selectedTask.dueDate.toString() : undefined}
                className={classNames(
                    selectedTask?.dueKind === DueKindEnum.DATETIME || "d-none",
                    "m-1",
                )}
                onChange={handleDateChange}
            />
            <input
                type="time"
                defaultValue={selectedTask && selectedTask.dueTime ? selectedTask.dueTime.toString() : undefined}
                className={classNames(
                    selectedTask?.dueKind === DueKindEnum.DATETIME || "d-none",
                    "m-1",
                )}
                onChange={handleTimeChange}
            />
        </div>
    )
};

export default Due;
