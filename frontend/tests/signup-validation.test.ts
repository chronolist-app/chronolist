import test from "node:test";
import assert from "node:assert/strict";
import { validateLoginId, validatePassword, validatePasswordConfirmation } from "../src/feature/signup/utils/validate.ts";

test("登録IDは前後の空白を除き5〜25文字で検証する", () => {
    for (const [length, ok] of [[4, false], [5, true], [25, true], [26, false]] as const) {
        assert.equal(validateLoginId(` ${"a".repeat(length)} `).ok, ok);
    }
    assert.equal(validateLoginId("  ").message, "ログインIDを入力してください");
    for (const value of ["user name", "user_123", "Ａuser123", "myADMINuser"]) {
        assert.equal(validateLoginId(value).ok, false);
    }
});

test("登録パスワードは8〜64文字のASCIIで英字と数字が必要", () => {
    for (const [length, ok] of [[7, false], [8, true], [64, true], [65, false]] as const) {
        assert.equal(validatePassword(`A1${"a".repeat(length - 2)}`).ok, ok);
    }
    assert.equal(validatePassword("").message, "パスワードを入力してください");
    for (const value of ["abcdefgh", "12345678", "Abc123あいう"]) assert.equal(validatePassword(value).ok, false);
    assert.equal(validatePassword(" A12345 ").ok, true);
});

test("確認用パスワードは必須で空白も含め完全一致させる", () => {
    assert.equal(validatePasswordConfirmation(" A12345 ", "").message, "パスワード（確認用）を入力してください");
    assert.equal(validatePasswordConfirmation(" A12345 ", "A12345").message, "パスワードが一致しません");
    assert.equal(validatePasswordConfirmation(" A12345 ", " A12345 ").ok, true);
});
