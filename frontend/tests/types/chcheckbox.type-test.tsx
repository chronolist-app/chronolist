import CHCheckbox, { type CHCheckboxProps } from "../../src/components/CHCheckbox";

const controlled = <CHCheckbox checked={false} onChange={checked => { const value: boolean = checked; void value; }} />;
const uncontrolled = <CHCheckbox defaultChecked onChange={checked => { const value: boolean = checked; void value; }} />;
const native = <CHCheckbox name="choice" value="yes" label="選択" required size="small"
    onClick={event => { const input: HTMLInputElement = event.currentTarget; void input; }}
    onFocus={event => { const input: HTMLInputElement = event.currentTarget; void input; }}
    onBlur={event => { const input: HTMLInputElement = event.currentTarget; void input; }}
    onKeyDown={event => { const input: HTMLInputElement = event.currentTarget; void input; }} />;
const omitted: CHCheckboxProps = {};
// @ts-expect-error 制御型と非制御型を混在させない
const mixed = <CHCheckbox checked defaultChecked onChange={() => {}} />;
// @ts-expect-error 制御型は通知先が必要
const missing = <CHCheckbox checked />;
// @ts-expect-error 色はprimary固定
const color = <CHCheckbox color="secondary" />;
// @ts-expect-error MUI属性は公開しない
const sx = <CHCheckbox sx={{}} />;
// @ts-expect-error MUI属性は公開しない
const slots = <CHCheckbox slotProps={{}} />;
void [controlled, uncontrolled, native, omitted, mixed, missing, color, sx, slots];
