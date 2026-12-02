import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

/** 日付のセクションを実際のキーボード操作で更新する。 */
async function setSection(field: Locator, name: string, value: string) {
    const section = field.getByRole('spinbutton', { name, exact: true });
    await section.focus();
    await section.press('Delete');
    await section.pressSequentially(value);
}

/** 開発用ページを読み、親Providerなしで共通部品を描画する。 */
async function openStates(page: Page) {
    const response = await page.goto('/e2e/chdatetimepicker.html');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('group', { name: '日時', exact: true })).toBeVisible();
}

test.describe('デスクトップの契約', () => {
    test.use({ timezoneId: 'Asia/Tokyo', viewport: { width: 1280, height: 1000 } });
    test('値・状態・部分入力・キーボードを確認する', async ({ page }) => {
        await openStates(page);
        const field = page.getByRole('group', { name: '日時', exact: true });
        const value = page.getByLabel('制御値', { exact: true });
        await expect(value).toHaveText('2026,12,2,9,30,45,123');
        await expect(field.getByRole('spinbutton', { name: 'Year', exact: true })).toHaveText('2026');
        await page.getByRole('button', { name: '親を再描画' }).click();
        await expect(value).toHaveText('2026,12,2,9,30,45,123');
        await expect(page.getByLabel('通知回数')).toHaveText('0');
        await page.getByRole('button', { name: '親から更新', exact: true }).click();
        await expect(field.getByRole('spinbutton', { name: 'Year', exact: true })).toHaveText('2027');
        await expect(value).toHaveText('2027,1,3,15,20,12,0');
        await page.getByRole('button', { name: '親から空にする' }).click();
        await expect(value).toHaveText('null');
        await setSection(field, 'Year', '2026');
        await page.getByRole('button', { name: '親を再描画' }).click();
        await expect(field.getByRole('spinbutton', { name: 'Year', exact: true })).toHaveText('2026');
        await expect(value).toHaveText('null');
        await setSection(field, 'Month', '12');
        await setSection(field, 'Day', '02');
        await setSection(field, 'Hours', '09');
        await setSection(field, 'Minutes', '30');
        await expect(value).toHaveText(/^2026,12,2,9,30,/);
        await setSection(field, 'Year', '0001');
        await expect(value).toHaveText('Invalid Date');
        await setSection(field, 'Year', '2026');
        await expect(value).toHaveText(/^2026,12,2,9,30,/);
        const minute = field.getByRole('spinbutton', { name: 'Minutes', exact: true });
        await minute.focus();
        await minute.press('ArrowUp');
        await expect(value).toHaveText(/^2026,12,2,9,31,/);
        await minute.press('Tab');
        await expect(field.getByRole('button', { name: /Choose date/ })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(field.getByRole('button', { name: /Choose date/ })).toBeFocused();
        await field.getByRole('button', { name: /Choose date/ }).click();
        await page.getByRole('gridcell', { name: '3', exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'OK', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(value).toHaveText(/^2026,12,3,9,31,/);
        await expect(page.getByLabel('日付値')).toHaveText('2026,12,2,9,30,45,0');
        const date = page.getByRole('group', { name: '日付のみ', exact: true });
        await date.getByRole('spinbutton', { name: 'Day', exact: true }).focus();
        await page.keyboard.press('ArrowUp');
        await expect(page.getByLabel('日付値')).toHaveText('2026,12,3,9,30,45,0');
        await date.getByRole('spinbutton', { name: 'Day', exact: true }).press('Delete');
        await expect(page.getByLabel('日付値')).toHaveText('null');
        await setSection(date, 'Day', '04');
        await expect(page.getByLabel('日付値')).toHaveText('2026,12,4,0,0,0,0');
        const required = page.getByRole('group', { name: /空の必須/ });
        await expect(required.getByRole('spinbutton').first()).toHaveAttribute('aria-required', 'true');
        await expect(page.getByRole('group', { name: '無効', exact: true }).getByRole('spinbutton').first()).toHaveAttribute('aria-disabled', 'true');
        await expect(page.getByRole('group', { name: '無効', exact: true }).getByRole('button')).toBeDisabled();
        await expect(page.getByRole('group', { name: '読み取り専用', exact: true }).getByRole('spinbutton').first()).toHaveAttribute('aria-readonly', 'true');
        await expect(page.getByRole('group', { name: '読み取り専用', exact: true }).getByRole('spinbutton').first()).not.toBeEditable();
        const error = page.getByRole('group', { name: '長いラベルとエラー表示の確認', exact: true });
        await expect(error).toHaveAttribute('aria-invalid', 'true');
        const description = await error.getAttribute('aria-describedby');
        await expect(page.locator(`[id="${description}"]`)).toContainText('入力した日時を確認');
        const small = await required.boundingBox();
        const medium = await field.boundingBox();
        expect(small!.height).toBeLessThan(medium!.height);
        await page.getByRole('button', { name: '親から不正値' }).click();
        await expect(value).toHaveText('Invalid Date');
        await setSection(field, 'Year', '2026');
        await setSection(field, 'Month', '12');
        await setSection(field, 'Day', '02');
        await setSection(field, 'Hours', '09');
        await setSection(field, 'Minutes', '30');
        await expect(value).toHaveText(/^2026,12,2,9,30,/);
    });
});

test.describe('モバイルの表示・選択', () => {
    test.use({ timezoneId: 'Asia/Tokyo', viewport: { width: 375, height: 1000 }, hasTouch: true });
    test('375pxで日時選択と説明が収まる', async ({ page }) => {
        await openStates(page);
        expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBeFalsy();
        const field = page.getByRole('group', { name: '日時', exact: true });
        const box = await field.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(375);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        const helper = page.getByText('入力した日時を確認してください。長い説明も画面幅に合わせて折り返して表示します。');
        await expect(helper).toBeVisible();
        expect(await helper.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
        await field.getByRole('button', { name: /Choose date/ }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const dialogBox = await dialog.boundingBox();
        expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
        expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(375);
        await dialog.getByRole('gridcell', { name: '3', exact: true }).click();
        await dialog.getByRole('button', { name: 'Next', exact: true }).click();
        await dialog.getByRole('option', { name: '10 hours', exact: true }).click();
        await dialog.getByRole('option', { name: '35 minutes', exact: true }).click();
        await dialog.getByRole('button', { name: 'OK', exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(page.getByLabel('制御値', { exact: true })).toHaveText('2026,12,3,10,35,45,123');
    });
});

test.describe('別地域の値境界', () => {
    test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 1000 } });
    test('ローカルDateの年月日時分を保持する', async ({ page }) => {
        await openStates(page);
        await expect(page.getByLabel('制御値', { exact: true })).toHaveText('2026,12,2,9,30,45,123');
        const field = page.getByRole('group', { name: '日時', exact: true });
        await expect(field.getByRole('spinbutton', { name: 'Hours', exact: true })).toHaveText('09');
        await setSection(field, 'Day', '03');
        await setSection(field, 'Hours', '15');
        await expect(page.getByLabel('制御値', { exact: true })).toHaveText('2026,12,3,15,30,45,123');
    });
});
