import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dueDateToPickerValue, pickerValueToDueDate } from '../src/feature/todolist/utils/due-date-picker.ts';

test('ToDoの日付は年跨ぎ・うるう日もローカル暦日で往復する', () => {
    for (const value of ['2026-12-31', '2027-01-01', '2028-02-29']) {
        const date = dueDateToPickerValue(value)!;
        assert.equal(pickerValueToDueDate(date).toString(), value);
        assert.deepEqual(dueDateToPickerValue(pickerValueToDueDate(date)), date);
    }
});

test('空欄は表示時null、保存時だけ今日へ補完する', () => {
    assert.equal(dueDateToPickerValue(null), null);
    const now = new Date();
    const saved = pickerValueToDueDate(null);
    assert.deepEqual([saved.year, saved.month, saved.date], [now.getFullYear(), now.getMonth() + 1, now.getDate()]);
    assert.throws(() => pickerValueToDueDate(new Date(NaN)), RangeError);
});

test('UTCより西でも暦日を保持する', () => {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
        import assert from 'node:assert/strict';
        import { dueDateToPickerValue, pickerValueToDueDate } from './src/feature/todolist/utils/due-date-picker.ts';
        for (const value of ['2026-12-31', '2027-01-01', '2028-02-29']) {
            const date = dueDateToPickerValue(value);
            assert.equal(date.getTimezoneOffset() > 0, true);
            assert.equal(pickerValueToDueDate(date).toString(), value);
        }
    `], { cwd: new URL('..', import.meta.url), env: { ...process.env, TZ: 'America/New_York' }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
});
