import { DueDate, DueTime } from '../entity/due-entities.ts';

/** APIの期日と時刻をローカル日時へ戻す。片方がnullならnull、不正な成分ならInvalid Dateを返す。 */
export const dueDateTimeToPickerValue = (dueDate: DueDate | null, dueTime: DueTime | null): Date | null => {
    if (dueDate === null || dueTime === null) return null;
    const { year, month, date } = dueDate;
    const { hour, minute } = dueTime;
    if (![year, month, date, hour, minute].every(Number.isInteger)
        || hour < 0 || hour > 23 || minute < 0 || minute > 59) return new Date(NaN);
    const value = new Date(0);
    value.setFullYear(year, month - 1, date);
    value.setHours(hour, minute, 0, 0);
    if (value.getFullYear() !== year || value.getMonth() !== month - 1 || value.getDate() !== date
        || value.getHours() !== hour || value.getMinutes() !== minute) return new Date(NaN);
    return value;
};

/**
 * 有効なローカル日時だけをAPIの年月日・時分へ分離する。
 * @throws RangeError - 不正なDateを渡した場合。
 */
export const pickerValueToDueDateTime = (value: Date): { dueDate: DueDate; dueTime: DueTime } => {
    if (!Number.isFinite(value.getTime())) throw new RangeError('不正な期日日時は保存できません');
    return {
        dueDate: new DueDate(value),
        dueTime: new DueTime(`${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`),
    };
};
