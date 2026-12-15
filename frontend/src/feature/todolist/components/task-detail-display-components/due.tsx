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
import CHDateTimePicker from "@/components/CHDateTimePicker";
import { dueDateTimeToPickerValue, pickerValueToDueDateTime } from "../../utils/due-datetime-picker";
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


/** DATETIMEのdraftと送信済み値をタスク単位で保持する。 */
const DateTimeInput = ({ dueDate, dueTime, onSave, onDraftChange }: {
    dueDate: DueDate | null,
    dueTime: DueTime | null,
    onSave: (value: Date) => void,
    onDraftChange: (value: Date | null) => void,
}) => {
    const external = dueDate?.toString() + '/' + dueTime?.toString();
    const [previous, setPrevious] = useState(external);
    const [draft, setDraft] = useState(() => dueDateTimeToPickerValue(dueDate, dueTime));
    const sentValue = useRef(external);
    if (previous !== external) {
        setPrevious(external);
        setDraft(dueDateTimeToPickerValue(dueDate, dueTime));
        sentValue.current = external;
    }
    return <CHDateTimePicker aria-label="期日の日時" value={draft} className="m-1"
        onChange={value => { setDraft(value); onDraftChange(value); }}
        onEditComplete={value => {
            if (value === null || !Number.isFinite(value.getTime())) return;
            const converted = pickerValueToDueDateTime(value);
            const next = converted.dueDate.toString() + '/' + converted.dueTime.toString();
            if (next === sentValue.current) return;
            sentValue.current = next;
            onSave(value);
        }} />;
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
    const pendingDateTime = useRef<{ taskId: number, value: Date | null, baseValue: string } | null>(null);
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
        const pendingTime = pendingDateTime.current;
        if (pendingTime && pendingTime.taskId !== selectedTaskId) {
            pendingDateTime.current = null;
            const previousTask = tasks.find(task => task.id === pendingTime.taskId);
            if (previousTask?.dueKind === DueKindEnum.DATETIME && pendingTime.value !== null
                && Number.isFinite(pendingTime.value.getTime())
                && previousTask.dueDate?.toString() + '/' + previousTask.dueTime?.toString() === pendingTime.baseValue) {
                const next = pickerValueToDueDateTime(pendingTime.value);
                if (next.dueDate.toString() + '/' + next.dueTime.toString() !== pendingTime.baseValue) {
                    updateTask({ ...previousTask, ...next }, true);
                }
            }
        }
        activeTask.current = selectedTask;
    });

    const handleSelect = (dueKind: DueKind) => {
        if (!selectedTask) return;
        activeTask.current = undefined;
        pendingDraft.current = null;
        pendingDateTime.current = null;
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

    return (
        <div className={TASK_DETAIL_DISPLAY_DUE_CLASS_NAMES} >
            <label id={`${dueKindId}-label`}><CHTypography as="span" variant="inherit">期日</CHTypography></label>
            <CHDropdown<DueKind>
                id={dueKindId}
                    aria-labelledby={`${dueKindId}-label`}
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
            {selectedTask?.dueKind === DueKindEnum.DATETIME && <DateTimeInput
                key={selectedTask.id} dueDate={selectedTask.dueDate} dueTime={selectedTask.dueTime}
                onDraftChange={value => {
                    pendingDateTime.current = { taskId: selectedTask.id, value,
                        baseValue: selectedTask.dueDate?.toString() + '/' + selectedTask.dueTime?.toString() };
                }}
                onSave={value => {
                    const current = activeTask.current;
                    if (current?.id !== selectedTask.id || current.dueKind !== DueKindEnum.DATETIME) return;
                    pendingDateTime.current = null;
                    updateTask({ ...current, ...pickerValueToDueDateTime(value) }, true);
                }} />}
        </div>
    )
};

export default Due;
