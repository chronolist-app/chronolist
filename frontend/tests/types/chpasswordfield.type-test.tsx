import CHPasswordField from "../../src/components/CHPasswordField";

const optionalLabel = <CHPasswordField autoComplete="current-password" />;
const nodeLabel = <CHPasswordField label={<span>秘密</span>} helperText="説明" error />;
const input = <CHPasswordField label="パスワード" value="値" disabled readOnly
    onChange={event => { const value: string = event.target.value; void value; }} />;
// @ts-expect-error 入力種別は表示切替が内部管理する
const type = <CHPasswordField type="text" />;
// @ts-expect-error 末尾の操作は表示切替専用とする
const adornment = <CHPasswordField endAdornment={<span />} />;
// @ts-expect-error パスワード入力は単一行のみ扱う
const multiline = <CHPasswordField multiline />;
// @ts-expect-error パスワード入力に行数は指定しない
const rows = <CHPasswordField rows={2} />;
void [optionalLabel, nodeLabel, input, type, adornment, multiline, rows];
