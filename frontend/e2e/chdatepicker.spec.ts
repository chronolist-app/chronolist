import { test, expect } from './fixtures';
import { isViteDevelopmentResponse } from './vite-environment';
import type { Locator } from '@playwright/test';

/** MUIの各セクションをキーボードで置き換える。 */
async function enterDate(group: Locator, text: string) {
    const [month, day, year] = text.split('/');
    for (const [name, value] of [['Month', month], ['Day', day], ['Year', year]]) {
        const section = group.getByRole('spinbutton', { name, exact: true });
        await section.click();
        await section.pressSequentially(value);
    }
}

test.describe('状態一覧', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 1000 });
        const response = await page.goto('/e2e/chdatepicker.html');
        expect(response).not.toBeNull();
        const vite = await page.evaluate(async () => {
            const response = await fetch('/@vite/client');
            return { status: response.status, contentType: response.headers.get('content-type') ?? '' };
        });
        test.skip(!isViteDevelopmentResponse(vite.status, vite.contentType), '状態一覧は開発用Viteでのみ配信する');
        expect(response!.ok()).toBeTruthy();
    });

    test('ローカル日付・空・不正・部分入力・親更新とカレンダー選択', async ({ page }) => {
        const field = page.getByRole('group', { name: '通常', exact: true });
        const value = page.getByRole('status', { name: '親の値' });
        const count = page.getByRole('status', { name: '通知回数' });
        await enterDate(field, '01/16/2026');
        await expect(value).toHaveText('2026-1-16');
        await enterDate(field, '01/15/2026');
        await expect(value).toHaveText('2026-1-15');
        await enterDate(field, '02/31/2026');
        await expect(value).toHaveText('不正');
        await expect(field).toHaveAttribute('aria-invalid', 'true');
        await enterDate(field, '01/15/2026');
        await expect(value).toHaveText('2026-1-15');
        await expect(field).toHaveAttribute('aria-invalid', 'false');
        await field.getByRole('spinbutton', { name: 'Day', exact: true }).click();
        await page.keyboard.press('Backspace');
        await page.getByRole('button', { name: '親から更新' }).focus();
        await expect(value).toHaveText('空');
        await enterDate(field, '01/15/2026');
        await expect(value).toHaveText('2026-1-15');
        const before = await count.textContent();
        await page.getByRole('button', { name: '親から更新' }).click();
        await expect(count).toHaveText(before!);
        await expect(field.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('16');
        await field.getByRole('button', { name: /Choose date/ }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('gridcell', { name: '15', exact: true }).click();
        await expect(value).toHaveText('2026-1-15');
        await expect(dialog).not.toBeVisible();
        await expect(field.getByRole('button', { name: /Choose date/ })).toBeFocused();
        await field.getByRole('button', { name: 'Clear' }).click();
        await expect(value).toHaveText('空');
    });

    test('状態・最小日・説明とロケールの契約', async ({ page }) => {
        const field = page.getByRole('group', { name: '通常', exact: true });
        await expect(field).toHaveAttribute('aria-describedby', 'date-description controlled-date-helper-text');
        await expect(field).toHaveAttribute('aria-labelledby', 'controlled-date-label');
        await expect(page.locator('#controlled-date-helper-text')).toHaveText('日付を入力してください');
        await expect(page.locator('label[for="controlled-date"]')).toHaveText('通常');
        await expect(page.locator('input#controlled-date')).toHaveAttribute('name', 'controlledDate');
        await expect(page.getByRole('group', { name: '必須' })).toContainText('MM');
        await expect(page.getByRole('group', { name: '必須' }).locator('input')).toHaveJSProperty('required', true);
        await expect(page.getByRole('group', { name: 'エラー', exact: true })).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByRole('group', { name: 'ラベルなし', exact: true })).toBeVisible();
        const count = page.getByRole('status', { name: '通知回数' });
        const before = await count.textContent();
        const disabled = page.getByRole('group', { name: '無効', exact: true });
        await expect(disabled.getByRole('button')).toBeDisabled();
        await expect(disabled.getByRole('spinbutton').first()).toHaveAttribute('aria-disabled', 'true');
        const readOnly = page.getByRole('group', { name: '読み取り専用', exact: true });
        await readOnly.getByRole('spinbutton').first().click();
        await page.keyboard.press('ArrowUp');
        await expect(count).toHaveText(before!);
        await expect(readOnly.getByRole('spinbutton').first()).toHaveText('01');
        const japanese = page.getByRole('group', { name: '日本語', exact: true });
        await expect(japanese.getByRole('spinbutton').first()).toHaveText('2026');
        await expect(japanese).toContainText('/');
        const iso = page.getByRole('group', { name: 'ISO', exact: true });
        await expect(iso.getByRole('spinbutton').first()).toHaveText('2026');
        await expect(iso).toContainText('-');
        const minimum = page.getByRole('group', { name: '最小日', exact: true });
        await minimum.getByRole('button', { name: /Choose date/ }).click();
        await expect(page.getByRole('gridcell', { name: '14', exact: true })).toBeDisabled();
        await expect(page.getByRole('gridcell', { name: '15', exact: true })).toBeEnabled();
        await page.keyboard.press('Escape');
    });

    for (const width of [375, 1280]) {
        test(`配置とTab移動 (${width}px)`, async ({ page }) => {
            await page.setViewportSize({ width, height: 1000 });
            const field = page.getByRole('group', { name: '通常', exact: true });
            const reference = page.getByRole('textbox', { name: '基準欄', exact: true });
            const box = (await field.boundingBox())!;
            const referenceBox = (await reference.locator('..').boundingBox())!;
            expect(Math.abs(box.x - referenceBox.x)).toBeLessThan(1);
            expect(Math.abs(box.width - referenceBox.width)).toBeLessThan(1);
            expect(Math.abs(box.height - referenceBox.height)).toBeLessThan(1);
            expect(await field.evaluate(element => getComputedStyle(element).fontSize)).toBe(await reference.evaluate(element => getComputedStyle(element).fontSize));
            expect((await page.getByRole('group', { name: '小サイズ', exact: true }).boundingBox())!.height).toBeLessThan(box.height);
            for (const element of [field, page.locator('label[for="controlled-date"]'), page.getByText(/長い補助文が/), reference]) {
                const bounds = (await element.boundingBox())!;
                expect(bounds.x).toBeGreaterThanOrEqual(0);
                expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
            }
            if (width === 375) expect((await page.getByText(/長い補助文が/).boundingBox())!.height).toBeGreaterThan(40);
            await field.getByRole('spinbutton').first().focus();
            await page.keyboard.press('Tab');
            await expect(field.getByRole('button', { name: /Choose date/ })).toBeFocused();
            await field.getByRole('button', { name: /Choose date/ }).click();
            const dialog = page.getByRole('dialog');
            const calendar = (await dialog.boundingBox())!;
            expect(calendar.x).toBeGreaterThanOrEqual(0);
            expect(calendar.x + calendar.width).toBeLessThanOrEqual(width);
            await dialog.getByRole('gridcell', { name: '16', exact: true }).click();
            await expect(page.getByRole('status', { name: '親の値' })).toHaveText('2026-1-16');
        });
    }

    test('coarseポインターのmobile選択・確定・フォーカス復帰', async ({ browser, baseURL }) => {
        const context = await browser.newContext({ baseURL, viewport: { width: 375, height: 1000 }, hasTouch: true, isMobile: true });
        const page = await context.newPage();
        await page.goto('/e2e/chdatepicker.html');
        const field = page.getByRole('group', { name: '通常', exact: true });
        const open = field.getByRole('button', { name: /Choose date/ });
        await open.click();
        const dialog = page.getByRole('dialog');
        const calendar = (await dialog.boundingBox())!;
        expect(calendar.x).toBeGreaterThanOrEqual(0);
        expect(calendar.x + calendar.width).toBeLessThanOrEqual(375);
        await dialog.getByRole('gridcell', { name: '16', exact: true }).click();
        await dialog.getByRole('button', { name: 'OK', exact: true }).click();
        await expect(dialog).not.toBeVisible();
        await expect(page.getByRole('status', { name: '親の値' })).toHaveText('2026-1-16');
        await expect(open).toBeFocused();
        const box = (await field.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(375);
        await context.close();
    });
});
