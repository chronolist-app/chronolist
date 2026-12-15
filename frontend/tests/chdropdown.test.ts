import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTsx } from "./helpers/load-tsx.ts";
import type { CHDropdownProps } from "../src/components/CHDropdown.tsx";

const { default: CHDropdown } = await loadTsx<typeof import("../src/components/CHDropdown.tsx")>(new URL("../src/components/CHDropdown.tsx", import.meta.url));
const options = [{ value: "HIGH", label: "高" }, { value: "MIDDLE", label: "中" }, { value: "LOW", label: "低" }] as const;
const render = (props: Partial<CHDropdownProps<string>> = {}) => renderToStaticMarkup(createElement(CHDropdown, { options, value: "HIGH", onChange: () => {}, ...props }));
const select = (html: string) => html.match(/<div\b[^>]*role="combobox"[^>]*>/)![0];

test("表示文言と値を分離し、controlled値を選択する", () => {
    const html = render();
    assert.match(html, />高<\/div>/);
    assert.match(render({ options: [{ value: "HIGH", label: createElement("span", null, "高") }] }), /<span>高<\/span>/);
});

test("明示IDとラベル・補足・外部説明・エラーを関連付ける", () => {
    const html = render({ id: "priority", label: "優先度", helperText: "説明", error: true, "aria-describedby": "external" });
    assert.match(html, /<label[^>]*id="priority-label"/);
    assert.match(select(html), /aria-labelledby="priority-label priority"/);
    assert.match(html, /id="priority-helper-text"/);
    assert.match(select(html), /aria-describedby="external priority-helper-text"/);
    assert.match(select(html), /aria-invalid="true"/);
    assert.match(html, /data-shrink="true"/);
    assert.match(select(render({ id: "external-field", "aria-labelledby": "external-label" })), /aria-labelledby="external-label external-field"/);
});

test("生成IDは複数インスタンスで一意", () => {
    const html = renderToStaticMarkup(createElement("div", null, ...[1, 2].map(key => createElement(CHDropdown, { key, options, value: "", onChange: () => {}, label: "選択" }))));
    const ids = [...html.matchAll(/<div[^>]*role="combobox"[^>]*id="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, 2);
    assert.notEqual(ids[0], ids[1]);
    for (const id of ids) assert.ok(html.includes(`id="${id}-label"`));
});

test("0を補足表示し、空補足は関連付けない", () => {
    assert.match(render({ id: "zero", helperText: 0 }), /id="zero-helper-text"[^>]*>0<\/p>/);
    for (const helperText of ["", false, null, undefined]) assert.doesNotMatch(select(render({ helperText })), /aria-describedby/);
});

test("標準属性と状態・サイズ・全幅を反映する", () => {
    const html = render({ required: true, disabled: true, size: "small", fullWidth: true, name: "priority", "aria-label": "選択", className: "outer", style: { width: 200 } });
    for (const attribute of ['aria-required="true"', 'aria-disabled="true"', 'aria-label="選択"']) assert.ok(select(html).includes(attribute));
    const input = html.match(/<input[^>]*>/)![0];
    assert.match(input, /name="priority"/);
    assert.match(input, /required=""/);
    assert.match(html, /MuiInputBase-sizeSmall/);
    assert.match(html, /MuiFormControl-fullWidth/);
    assert.match(html, /class="[^"]*outer/);
    assert.doesNotMatch(render({ size: "medium" }), /MuiInputBase-sizeSmall/);
    assert.doesNotMatch(render(), /MuiInputBase-sizeSmall/);
});

test("空optionsと不一致値は未選択を表示し、通知しない", () => {
    let calls = 0;
    for (const props of [{ options: [] }, { value: "UNKNOWN" }]) {
        const html = render({ ...props, onChange: () => { calls++; } });
        assert.match(html, /<input[^>]*value=""/);
        assert.doesNotMatch(html, />高<\/div>/);
    }
    assert.equal(calls, 0);
});
