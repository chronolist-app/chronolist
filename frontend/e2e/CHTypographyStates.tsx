import Typography from "@mui/material/Typography";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CHTypography, { type CHTypographyVariant } from "../src/components/CHTypography";

const variants: CHTypographyVariant[] = ["pageTitle", "sectionTitle", "title", "body", "bodySmall", "caption"];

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
    </main>;
}
