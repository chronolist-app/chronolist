import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import type { CSSProperties, HTMLAttributes } from "react";

/** 文字の用途を表す。HTML要素はasで独立して選択できる。 */
export type CHTypographyVariant = "pageTitle" | "sectionTitle" | "title" | "body" | "bodySmall" | "caption" | "displayTitle" | "label" | "inherit";
/** 文字を描画するHTML要素。 */
export type CHTypographyElement = "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span" | "div" | "dt" | "dd";
/** 親からの継承、またはテーマの文字色。 */
export type CHTypographyColor = "inherit" | "text" | "muted" | "danger";
/** テーマに定義された文字の太さ。 */
export type CHTypographyWeight = "regular" | "medium" | "bold";

/** 標準HTML属性と、文字の用途・要素・色・太さ・折り返しを指定する。styleは標準CSSとして扱い、明示指定を優先する。 */
export type CHTypographyProps = Omit<HTMLAttributes<HTMLElement>, "color"> & {
    variant?: CHTypographyVariant;
    as?: CHTypographyElement;
    color?: CHTypographyColor;
    weight?: CHTypographyWeight;
    /** 文字の折り返し方法。未指定時は既存の文字スタイルを維持する。 */
    whiteSpace?: CSSProperties["whiteSpace"];
};

const VARIANTS = {
    displayTitle: { theme: "h2", element: "h2" },
    label: { theme: "subtitle2", element: "p" },
    inherit: { theme: "inherit", element: "span" },
    pageTitle: { theme: "h4", element: "h1" },
    sectionTitle: { theme: "h5", element: "h2" },
    title: { theme: "h6", element: "h3" },
    body: { theme: "body1", element: "p" },
    bodySmall: { theme: "body2", element: "p" },
    caption: { theme: "caption", element: "span" },
} as const;

/** テーマの文字スタイルを保ち、用途と文書の見出し構造を分けて指定できる共通文字表示。 */
const CHTypography = ({ variant = "body", as, color = "inherit", weight, whiteSpace, ...attributes }: CHTypographyProps) => {
    const theme = useTheme();
    const selected = VARIANTS[variant];
    const colors = { inherit: "inherit", text: theme.palette.text.primary, muted: theme.palette.text.secondary, danger: theme.palette.error.main };
    const weights = { regular: theme.typography.fontWeightRegular, medium: theme.typography.fontWeightMedium, bold: theme.typography.fontWeightBold };
    return <Typography {...attributes} variant={selected.theme} component={as ?? selected.element}
        sx={{ ...(selected.theme === "inherit" ? {
            fontFamily: "inherit", fontSize: "inherit", fontWeight: "inherit", lineHeight: "inherit", letterSpacing: "inherit",
        } : theme.typography[selected.theme]), color: colors[color], ...(weight === undefined ? {} : { fontWeight: weights[weight] }),
            ...(whiteSpace === undefined ? {} : { whiteSpace }) }} />;
};

export default CHTypography;
