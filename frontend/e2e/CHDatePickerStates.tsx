import { useState } from 'react';
import CHDatePicker from '../src/components/CHDatePicker';
import CHTextField from '../src/components/CHTextField';

/** Providerのない画面で、親の値と通知回数を観測する検証専用状態一覧。 */
export const DatePickerStates = () => {
    const [value, setValue] = useState<Date | null>(new Date(2026, 0, 15));
    const [count, setCount] = useState(0);
    const [selection, setSelection] = useState<Date | null>(new Date(2026, 0, 17));
    const [confirmed, setConfirmed] = useState<Date[]>([]);
    const [selectionEdits, setSelectionEdits] = useState<(Date | null)[]>([]);
    const [completed, setCompleted] = useState<(Date | null)[]>([]);
    const onChange = (date: Date | null) => { setValue(date); setCount(previous => previous + 1); };
    const display = value === null ? '空' : Number.isNaN(value.getTime()) ? '不正' : `${value.getFullYear()}-${value.getMonth() + 1}-${value.getDate()}`;
    return <main style={{ padding: 16, display: 'grid', gap: 24, maxWidth: 760 }}>
        <CHDatePicker id="controlled-date" name="controlledDate" label="通常" value={value} onChange={onChange} error={false} fullWidth
            helperText="日付を入力してください" aria-describedby="date-description" />
        <span id="date-description">ローカル日付</span>
        <output aria-label="親の値">{display}</output>
        <output aria-label="通知回数">{count}</output>
        <button type="button" onClick={() => setValue(new Date(2026, 0, 16))}>親から更新</button>
        <CHTextField label="基準欄" fullWidth />
        <CHDatePicker label="最小日" value={new Date(2026, 0, 15)} onChange={onChange} minDate={new Date(2026, 0, 15, 23)} fullWidth />
        <CHDatePicker label="必須" value={null} onChange={onChange} required fullWidth />
        <CHDatePicker label="無効" value={new Date(2026, 0, 15)} onChange={onChange} disabled fullWidth />
        <CHDatePicker label="読み取り専用" value={new Date(2026, 0, 15)} onChange={onChange} readOnly fullWidth />
        <CHDatePicker label="エラー" value={value} onChange={onChange} error fullWidth
            helperText={'長い補助文が狭い画面でも折り返され、最後まで読めることを確認します。'.repeat(3)} />
        <CHDatePicker label="日本語" value={new Date(2026, 0, 15)} onChange={onChange} locale="ja" fullWidth />
        <CHDatePicker label="ISO" value={new Date(2026, 0, 15)} onChange={onChange} dateFormat="iso" fullWidth />
        <CHDatePicker label="小サイズ" value={value} onChange={onChange} size="small" fullWidth />
        <CHDatePicker value={null} onChange={onChange} aria-label="ラベルなし" fullWidth />
        <button type="button">最後の操作</button>
        <CHDatePicker label="編集確定" value={value === null ? null : new Date(value.getTime())} onChange={onChange} autoFocus fullWidth
            onEditComplete={date => setCompleted(previous => [...previous, date])} />
        <output aria-label="編集確定回数">{completed.length}</output>
        <output aria-label="編集確定値">{completed.map(date => date === null ? '空' : Number.isNaN(date.getTime()) ? '不正' : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`).join(',')}</output>
        <button type="button">編集確定の次</button>
        <CHDatePicker label="選択確定" value={selection} onChange={setSelection} fullWidth
            onSelectionConfirm={date => setConfirmed(previous => [...previous, date])}
            onEditComplete={date => setSelectionEdits(previous => [...previous, date])} />
        <output aria-label="選択確定回数">{confirmed.length}</output>
        <output aria-label="選択確定値">{confirmed.map(date => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`).join(',')}</output>
        <output aria-label="選択draft">{selection?.getDate()}</output>
        <output aria-label="選択編集回数">{selectionEdits.length}</output>
        <button type="button">選択確定の次</button>
    </main>;
};
