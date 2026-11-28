import Typography from "@mui/material/Typography";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CHTypography, { type CHTypographyVariant } from "../src/components/CHTypography";
import { useState } from "react";
import EditableText from "../src/components/EditableText";
import EditableDateText from "../src/components/EditableDateText";
import EditableTimeText from "../src/components/EditableTimeText";
import EditableNumberText from "../src/components/EditableNumberText";
import { Time } from "../src/utils/time";

const variants: CHTypographyVariant[] = ["pageTitle", "sectionTitle", "title", "body", "bodySmall", "caption", "displayTitle", "label"];

/** 外部値同期と確定結果を実ブラウザから確認する。 */
function EditableStates() {
    const [external, setExternal] = useState(false);
    const [result, setResult] = useState("");
    const style = { fontSize: "23px", fontWeight: 700, textAlign: "center" } as const;
    return <section data-testid="editables">
        <button onClick={() => setExternal(!external)}>外部値変更</button>
        <output data-testid="edit-result">{result}</output>
        <div data-testid="edit-text"><EditableText value={external ? "変更後" : "文字"} onChange={value => setResult(`text:${value}`)} variant="inherit" as="span" className="editable-custom" style={style} /></div>
        <div data-testid="edit-date"><EditableDateText value={new Date(external ? "2026-02-04T00:00:00" : "2026-02-03T00:00:00")} minDate={new Date("2026-02-01T00:00:00")} onChange={value => setResult(`date:${value.getDate()}`)} className="editable-custom" style={style} /></div>
        <div data-testid="edit-time"><EditableTimeText value={new Time(external ? "11:45" : "10:30")} onChange={value => setResult(`time:${value.toString()}`)} className="editable-custom" style={style} /></div>
        <div data-testid="edit-number"><EditableNumberText value={external ? 5 : 0} onChange={value => setResult(`number:${value}`)} className="editable-custom" style={style} /></div>
    </section>;
}

/** 製品ルートから独立した文字表示の検証用一覧。import時には描画しない。 */
export function TypographyStates() {
    return <main style={{ padding: 12 }}>
        {(["light", "dark"] as const).map(mode => {
            const theme = createTheme({ palette: { mode } });
            return <ThemeProvider theme={theme} key={mode}>
                <section data-testid={mode} style={{ background: theme.palette.background.default, color: "rgb(12, 100, 180)", padding: 8 }}>
                    {variants.map(variant => <div key={variant}>
                        <CHTypography variant={variant} data-testid={variant}>{variant} 日本語の文字</CHTypography>
                        <CHTypography variant={variant} as="div" data-testid={`${variant}-as`}>要素変更</CHTypography>
                    </div>)}
                    <Typography variant="h6" data-testid="mui-title">比較対象</Typography>
                    <Typography variant="h2" data-testid="mui-displayTitle">比較対象</Typography>
                    <Typography variant="subtitle2" data-testid="mui-label">比較対象</Typography>
                    <div data-testid="inherit-parent" style={{ fontFamily: "monospace", fontSize: "19px", fontWeight: 600, lineHeight: "29px", letterSpacing: "2px" }}>
                        <CHTypography variant="inherit" data-testid="inherit">親書式</CHTypography>
                        <CHTypography variant="inherit" as="div" data-testid="inherit-as" style={{ fontSize: "21px" }}>上書き</CHTypography>
                    </div>
                    {(["inherit", "text", "muted", "danger"] as const).map(color => <CHTypography color={color} key={color} data-testid={`color-${color}`}>{color}</CHTypography>)}
                    {(["regular", "medium", "bold"] as const).map(weight => <CHTypography weight={weight} key={weight} data-testid={`weight-${weight}`}>{weight}</CHTypography>)}
                    <CHTypography variant="title" as="h6" data-testid="heading">明示見出し</CHTypography>
                    <dl><CHTypography as="dt">用語</CHTypography><CHTypography as="dd">説明</CHTypography></dl>
                    <div style={{ width: 180, overflowWrap: "anywhere" }}>
                        <CHTypography data-testid="long-ja">{"長い日本語を折り返して表示する".repeat(8)}</CHTypography>
                        <CHTypography data-testid="long-en">{"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".repeat(8)}</CHTypography>
                    </div>
                </section>
            </ThemeProvider>;
        })}
        <ThemeProvider theme={createTheme({ typography: { h6: { fontSize: "28px", fontWeight: 600 } } })}>
            <CHTypography variant="title" data-testid="custom-title">テーマ変更</CHTypography>
        </ThemeProvider>
        <ThemeProvider theme={createTheme({ typography: { h6: { fontSize: "18px", "@media (min-width:600px)": { fontSize: "24px" } } } })}>
            <CHTypography variant="title" as="div" data-testid="responsive-title">レスポンシブテーマ</CHTypography>
        </ThemeProvider>
        <EditableStates />
    </main>;
}
