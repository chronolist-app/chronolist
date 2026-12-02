import { useState } from "react";
import CHDateTimePicker from "../src/components/CHDateTimePicker";

/** Dateのローカル要素を、UTC変換せず検証画面に表示する。 */
function describe(value: Date | null) {
    if (value === null) return "null";
    if (Number.isNaN(value.getTime())) return "Invalid Date";
    return [value.getFullYear(), value.getMonth() + 1, value.getDate(), value.getHours(), value.getMinutes(), value.getSeconds(), value.getMilliseconds()].join(",");
}

/** Providerを呼出側に置かず、状態・制御値・通知を確認する開発用一覧。 */
export function DateTimePickerStates() {
    const [value, setValue] = useState<Date | null>(new Date(2026, 11, 2, 9, 30, 45, 123));
    const [date, setDate] = useState<Date | null>(new Date(2026, 11, 2, 9, 30, 45));
    const [empty, setEmpty] = useState<Date | null>(null);
    const [render, setRender] = useState(0);
    const [notifications, setNotifications] = useState(0);
    return <main style={{ padding: 16, maxWidth: 560, display: "grid", gap: 24 }}>
        <CHDateTimePicker id="controlled" name="start" label="日時" value={value} onChange={next => { setValue(next); setNotifications(count => count + 1); }} format="YYYY/MM/DD HH:mm" fullWidth />
        <output aria-label="制御値">{describe(value)}</output>
        <output aria-label="通知回数">{notifications}</output>
        <button onClick={() => setRender(render + 1)}>親を再描画 {render}</button>
        <button onClick={() => setValue(new Date(2027, 0, 3, 15, 20, 12))}>親から更新</button>
        <button onClick={() => setValue(null)}>親から空にする</button>
        <button onClick={() => setValue(new Date(NaN))}>親から不正値</button>
        <CHDateTimePicker label="日付のみ" mode="date" value={date} onChange={setDate} format="YYYY/MM/DD" fullWidth />
        <output aria-label="日付値">{describe(date)}</output>
        <CHDateTimePicker label="空の必須" value={empty} onChange={setEmpty} required size="small" fullWidth />
        <CHDateTimePicker label="無効" value={value} onChange={setValue} disabled fullWidth />
        <CHDateTimePicker label="読み取り専用" value={value} onChange={setValue} readOnly fullWidth />
        <CHDateTimePicker label="長いラベルとエラー表示の確認" value={value} onChange={setValue} error helperText="入力した日時を確認してください。長い説明も画面幅に合わせて折り返して表示します。" fullWidth />
    </main>;
}
