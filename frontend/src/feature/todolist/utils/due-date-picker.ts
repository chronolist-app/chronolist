import { DueDate } from '../entity/due-entities.ts';
import { fromDateString } from '../../../utils/date.ts';
import type { DateString } from '../../../types/date.ts';

/** APIの文字列もDueDateも、UTCを経由せずローカル年月日へ戻す。 */
export const dueDateToPickerValue = (value: DueDate | string | null): Date | null => {
    if (value === null) return null;
    return fromDateString((typeof value === 'string' ? value : value.toString()) as DateString);
};

/** 空欄だけ今日へ補完し、不正な完成値は保存境界で拒否する。 */
export const pickerValueToDueDate = (value: Date | null): DueDate => {
    if (value !== null && !Number.isFinite(value.getTime())) throw new RangeError('不正な期日は保存できません');
    return value === null ? new DueDate() : new DueDate(value);
};
