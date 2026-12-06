import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { DueDate, DueTime } from '../src/feature/todolist/entity/due-entities.ts';
import { dueDateTimeToPickerValue, pickerValueToDueDateTime } from '../src/feature/todolist/utils/due-datetime-picker.ts';

test('ToDo日時はローカル年月日時分で往復する', () => {
    for (const [year, month, day, hour, minute] of [[2026, 12, 31, 23, 59], [2027, 1, 1, 0, 0], [2028, 2, 29, 0, 0]]) {
        const value = new Date(year, month - 1, day, hour, minute);
        const { dueDate, dueTime } = pickerValueToDueDateTime(value);
        assert.deepEqual(dueDateTimeToPickerValue(dueDate, dueTime), value);
    }
});

test('欠落はnull、不正値は保存前に判別できる', () => {
    assert.equal(dueDateTimeToPickerValue(null, new DueTime()), null);
    assert.equal(dueDateTimeToPickerValue(new DueDate(), null), null);
    for (const time of ['24:00', '23:60', 'invalid']) {
        assert.ok(Number.isNaN(dueDateTimeToPickerValue(new DueDate(2026, 12, 31), new DueTime(time))!.getTime()));
    }
    assert.throws(() => pickerValueToDueDateTime(new Date(NaN)), RangeError);
});

test('東京とニューヨークでも同じ暦日・時分を保持する', () => {
    for (const TZ of ['Asia/Tokyo', 'America/New_York']) {
        const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
            import assert from 'node:assert/strict';
            import { DueDate, DueTime } from './src/feature/todolist/entity/due-entities.ts';
            import { dueDateTimeToPickerValue, pickerValueToDueDateTime } from './src/feature/todolist/utils/due-datetime-picker.ts';
            for (const [year, month, day, hour, minute] of [[2026,12,31,23,59], [2027,1,1,0,0], [2028,2,29,0,0]]) {
                const date = new DueDate(year, month, day);
                const time = new DueTime(String(hour).padStart(2,'0') + ':' + String(minute).padStart(2,'0'));
                const value = dueDateTimeToPickerValue(date, time);
                assert.deepEqual([value.getFullYear(), value.getMonth()+1, value.getDate(), value.getHours(), value.getMinutes()], [year,month,day,hour,minute]);
                const saved = pickerValueToDueDateTime(value);
                assert.equal(saved.dueDate.toString(), date.toString());
                assert.equal(saved.dueTime.toString(), time.toString());
            }
        `], { cwd: new URL('..', import.meta.url), env: { ...process.env, TZ }, encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);
    }
});
