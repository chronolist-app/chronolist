import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTsx } from "./helpers/load-tsx.ts";
import type { CHTypographyProps } from "../src/components/CHTypography.tsx";

const { default: CHTypography } = await loadTsx<typeof import("../src/components/CHTypography.tsx")>(new URL("../src/components/CHTypography.tsx", import.meta.url));
const render = (props: CHTypographyProps) => renderToStaticMarkup(createElement(CHTypography, props));
const variants = { pageTitle: ["h1", "h4"], sectionTitle: ["h2", "h5"], title: ["h3", "h6"], body: ["p", "body1"], bodySmall: ["p", "body2"], caption: ["span", "caption"], displayTitle: ["h2", "h2"], label: ["p", "subtitle2"], inherit: ["span", "inherit"] } as const;

test("全variantの既定タグとテーマの文字スタイルを対応させる", () => {
    for (const [variant, [tag, theme]] of Object.entries(variants)) {
        const html = render({ variant: variant as keyof typeof variants, children: "文字" });
        assert.match(html, new RegExp(`<${tag}[^>]*>文字</${tag}>`));
        assert.ok(html.includes(`MuiTypography-${theme}`));
    }
    assert.match(render({ children: "既定" }), /<p[^>]*>既定<\/p>/);
});

test("全as指定でもvariantの文字スタイルと標準属性を保持する", () => {
    for (const as of ["h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "div", "dt", "dd"] as const) {
        const html = render({ variant: "title", as, id: "text", "aria-label": "説明", className: "custom", style: { marginTop: 7 }, children: "内容" });
        assert.match(html, new RegExp(`<${as}[^>]*>内容</${as}>`));
        for (const value of ['id="text"', 'aria-label="説明"', 'custom', 'margin-top:7px', 'MuiTypography-h6']) assert.ok(html.includes(value), value);
    }
});

test("whiteSpaceを文字スタイルへ反映しDOM属性には渡さない", () => {
    for (const whiteSpace of ["nowrap", "normal"] as const) {
        const html = render({ whiteSpace, children: "文字" });
        assert.ok(html.includes(`white-space:${whiteSpace}`));
        assert.doesNotMatch(html, /<p[^>]*\swhitespace=/i);
    }
});

test("whiteSpace省略時は折り返しスタイルを追加せずstyleの上書きを維持する", () => {
    assert.doesNotMatch(render({ children: "文字" }), /white-space:/);
    const html = render({ whiteSpace: "nowrap", style: { whiteSpace: "normal" }, children: "文字" });
    assert.match(html, /<p[^>]*style="white-space:normal"/);
});
