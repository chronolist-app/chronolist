import test from "node:test";
import assert from "node:assert/strict";
import { COLOR_PALETTE, DEFAULT_COLOR_ID, toColorId, toHtmlColor } from "../src/utils/color-palette.ts";

const EXPECTED_COLORS = [
    ["GRAY", "#808080"],
    ["RED", "#FF0000"],
    ["ORANGE", "#FFA500"],
    ["YELLOW", "#FFFF00"],
    ["GREEN", "#008000"],
    ["BLUE", "#0000FF"],
    ["INDIGO", "#4B0082"],
    ["VIOLET", "#EE82EE"],
    ["PURPLE", "#800080"],
    ["PINK", "#FFC0CB"],
] as const;

test("共通パレットは定められた順序の10色で、IDは英語大文字かつ8文字以内", () => {
    assert.deepEqual(Object.entries(COLOR_PALETTE), EXPECTED_COLORS);
    assert.equal(DEFAULT_COLOR_ID, "GRAY");
    assert.equal(Object.hasOwn(COLOR_PALETTE, "BLACK"), false);
    for (const [colorId] of EXPECTED_COLORS) {
        assert.match(colorId, /^[A-Z]{1,8}$/);
    }
});

for (const [colorId, htmlColor] of EXPECTED_COLORS) {
    test(`${colorId}とHTMLカラーコードを相互変換する`, () => {
        assert.equal(toHtmlColor(colorId), htmlColor);
        assert.equal(toColorId(htmlColor), colorId);
        assert.equal(toColorId(` ${htmlColor.toLowerCase()} `), colorId);
        assert.equal(toColorId(colorId), colorId);
        assert.equal(toColorId(` ${colorId.toLowerCase()} `), colorId);
    });
}

for (const [legacyColor, colorId] of [
    [" blue ", "BLUE"],
    ["Grey", "GRAY"],
    ["#f00", "RED"],
    ["#0000ff", "BLUE"],
] as const) {
    test(`旧値${JSON.stringify(legacyColor)}を${colorId}へ正規化する`, () => {
        assert.equal(toColorId(legacyColor), colorId);
    });
}

for (const unsupportedColor of ["unknown", "", "#ggg", "BLACK", "black", "#000000", "#000"]) {
    test(`非対応値${JSON.stringify(unsupportedColor)}は既定色へ変換する`, () => {
        assert.equal(toColorId(unsupportedColor), "GRAY");
    });
}
