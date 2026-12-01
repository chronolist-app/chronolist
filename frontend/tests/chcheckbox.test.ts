import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { loadTsx } from "./helpers/load-tsx.ts";
import type { CHCheckboxProps } from "../src/components/CHCheckbox.tsx";

const { default: CHCheckbox } = await loadTsx<typeof import("../src/components/CHCheckbox.tsx")>(new URL("../src/components/CHCheckbox.tsx", import.meta.url));
const render = (props: CHCheckboxProps = {}) => renderToStaticMarkup(createElement(CHCheckbox, props));
const input = (html: string) => html.match(/<input\b[^>]*>/)![0];

test("制御型と非制御型の初期値を反映する", () => {
    for (const props of [{ checked: true, onChange: () => {} }, { defaultChecked: true }]) assert.match(input(render(props)), /checked=""/);
    for (const props of [{ checked: false, onChange: () => {} }, {}]) assert.doesNotMatch(input(render(props)), /checked=/);
});

test("標準属性をinputへ渡し、外側の属性と分離する", () => {
    const html = render({ id: "choice", name: "choice", value: "yes", disabled: true, required: true,
        "aria-label": "選択", "aria-describedby": "help", className: "outer", style: { margin: 3 } });
    for (const attribute of ['type="checkbox"', 'id="choice"', 'name="choice"', 'value="yes"', 'disabled=""', 'required=""', 'aria-label="選択"', 'aria-describedby="help"']) assert.ok(input(html).includes(attribute), attribute);
    assert.match(html, /class="[^"]*outer/);
    assert.match(html, /margin:3px/);
    assert.doesNotMatch(input(html), /outer|margin:/);
});

test("明示IDと生成IDでlabelを関連付け、生成IDは一意にする", () => {
    assert.match(render({ id: "explicit", label: "選択" }), /<label[^>]*for="explicit"/);
    const html = renderToStaticMarkup(createElement("div", null, ...[1, 2].map(key => createElement(CHCheckbox, { key, label: "選択" }))));
    const ids = [...html.matchAll(/<input[^>]*id="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, 2);
    assert.notEqual(ids[0], ids[1]);
    for (const id of ids) assert.ok(html.includes(`for="${id}"`));
    assert.doesNotMatch(render(), /<label/);
});

test("サイズの既定はmediumでprimaryをThemeの既定色より優先する", () => {
    assert.match(render({ size: "small" }), /MuiSvgIcon-fontSizeSmall/);
    for (const props of [{}, { size: "medium" as const }]) assert.match(render(props), /MuiSvgIcon-fontSizeMedium/);
    const theme = createTheme({ components: { MuiCheckbox: { defaultProps: { color: "secondary" } } } });
    const html = renderToStaticMarkup(createElement(ThemeProvider, { theme, children: createElement(CHCheckbox, { defaultChecked: true }) }));
    assert.match(html, /MuiCheckbox-colorPrimary/);
    assert.doesNotMatch(html, /MuiCheckbox-colorSecondary/);
});
