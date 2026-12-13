import { useState } from 'react';
import CHDropdown from '../src/components/CHDropdown';

const options = [{ value: 'HIGH', label: '高' }, { value: 'MIDDLE', label: <span data-testid="node-label">中</span> }, { value: 'LOW', label: '低' }] as const;
type Priority = typeof options[number]['value'];

/** 開発用HTMLからのみ読み込む単一選択欄の状態・操作確認画面。 */
export const DropdownStates = () => {
    const [value, setValue] = useState<Priority>('HIGH');
    const [calls, setCalls] = useState(0);
    const [required, setRequired] = useState<Priority | ''>('');
    const [submissions, setSubmissions] = useState(0);
    const [available, setAvailable] = useState(true);
    return <main style={{ padding: 16, display: 'grid', gap: 24 }}>
        <CHDropdown label="通常" options={available ? options : []} value={value} fullWidth
            onChange={next => { setValue(next); setCalls(count => count + 1); }} />
        <output aria-label="通知回数">{calls}</output>
        <output aria-label="通知値">{value}</output>
        <button onClick={() => setValue('LOW')}>外部からLOW</button>
        <button onClick={() => setAvailable(current => !current)}>選択肢を切替</button>
        <CHDropdown label="小サイズ" options={options} value="HIGH" onChange={() => {}} size="small" fullWidth helperText="補足" />
        <CHDropdown label="標準サイズ" options={options} value="HIGH" onChange={() => {}} size="medium" fullWidth />
        <form onSubmit={event => { event.preventDefault(); setSubmissions(count => count + 1); }}>
            <CHDropdown label="必須" options={options} value={required} onChange={setRequired} required fullWidth />
            <button type="submit">送信</button>
        </form>
        <output aria-label="送信回数">{submissions}</output>
        <CHDropdown label="無効" options={options} value="HIGH" onChange={() => setCalls(count => count + 1)} disabled fullWidth />
        <CHDropdown label="長いラベルとエラー表示の確認" options={options} value="" onChange={() => {}} error fullWidth
            helperText={'長い補足文が狭い画面でも折り返され、最後まで読めることを確認します。'.repeat(3)} />
        <CHDropdown label="空の選択肢" options={[]} value="" onChange={() => {}} fullWidth />
        <CHDropdown<string> label="不一致値" options={options} value="UNKNOWN" onChange={() => {}} fullWidth />
        <CHDropdown label="生成ID一つ目" options={options} value="" onChange={() => {}} helperText={0} fullWidth />
        <CHDropdown label="生成ID二つ目" options={options} value="" onChange={() => {}} fullWidth />
    </main>;
};
