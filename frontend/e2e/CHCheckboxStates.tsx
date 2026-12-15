import { useState } from 'react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import CHCheckbox from '../src/components/CHCheckbox';

const theme = createTheme({ palette: { primary: { main: '#00695c' } }, components: { MuiCheckbox: { defaultProps: { color: 'secondary' } } } });

/** 開発用HTMLからのみ描画するチェック欄の状態・操作確認画面。 */
export const CheckboxStates = () => {
    const [checked, setChecked] = useState(false);
    const [calls, setCalls] = useState(0);
    const [last, setLast] = useState('未通知');
    const [fixedCalls, setFixedCalls] = useState(0);
    const [defaults, setDefaults] = useState(true);
    const [uncontrolledCalls, setUncontrolledCalls] = useState(0);
    const [disabledCalls, setDisabledCalls] = useState(0);
    return <ThemeProvider theme={theme}><main style={{ padding: 16, display: 'grid', gap: 16 }}>
        <CHCheckbox label="制御型" checked={checked} onChange={next => { setChecked(next); setCalls(count => count + 1); setLast(`${typeof next}:${next}`); }} />
        <output aria-label="通知回数">{calls}</output><output aria-label="通知値">{last}</output>
        <button onClick={() => setChecked(value => !value)}>親から切替</button>
        <CHCheckbox label="false固定" checked={false} onChange={next => { setFixedCalls(count => count + 1); setLast(`${typeof next}:${next}`); }} />
        <output aria-label="固定通知回数">{fixedCalls}</output>
        <CHCheckbox label="非制御型" defaultChecked={defaults} onChange={() => setUncontrolledCalls(count => count + 1)} />
        <output aria-label="非制御通知回数">{uncontrolledCalls}</output>
        <button onClick={() => setDefaults(value => !value)}>初期値を切替</button>
        <CHCheckbox label="初期値省略" />
        <CHCheckbox label="小サイズ" size="small" defaultChecked />
        <CHCheckbox label="標準サイズ" defaultChecked />
        <CHCheckbox label="必須" required />
        <CHCheckbox label="無効" disabled defaultChecked onChange={() => setDisabledCalls(count => count + 1)} />
        <output aria-label="無効通知回数">{disabledCalls}</output>
        <CHCheckbox label={'長いラベルが狭い画面でも折り返して表示されることを確認します。'.repeat(4)} />
        <CHCheckbox aria-label="ラベルなしの選択" />
    </main></ThemeProvider>;
};
