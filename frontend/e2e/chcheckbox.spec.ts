import { test, expect } from './fixtures';

test.describe('状態一覧', () => {
    for (const width of [375, 1280]) {
        test(`状態管理・キーボード・表示 (${width}px)`, async ({ page }) => {
            await page.setViewportSize({ width, height: 1200 });
            expect((await page.goto('/e2e/chcheckbox.html'))!.ok()).toBeTruthy();
            const normal = page.getByRole('checkbox', { name: '制御型', exact: true });
            const calls = page.getByLabel('通知回数', { exact: true });
            await expect(normal).not.toBeChecked();
            await page.getByRole('button', { name: '親から切替' }).click();
            await expect(normal).toBeChecked();
            await expect(calls).toHaveText('0');
            await page.getByText('制御型', { exact: true }).click();
            await expect(normal).not.toBeChecked();
            await expect(calls).toHaveText('1');
            await expect(page.getByLabel('通知値', { exact: true })).toHaveText('boolean:false');
            await page.getByRole('button', { name: '親から切替' }).focus();
            await page.keyboard.press('Shift+Tab');
            await expect(normal).toBeFocused();
            await expect(normal.locator('..')).toHaveClass(/Mui-focusVisible/);
            await normal.press('Space');
            await expect(normal).toBeChecked();
            await expect(calls).toHaveText('2');
            await expect(page.getByLabel('通知値', { exact: true })).toHaveText('boolean:true');
            const fixed = page.getByRole('checkbox', { name: 'false固定' });
            await fixed.click();
            await expect(fixed).not.toBeChecked();
            await expect(page.getByLabel('固定通知回数')).toHaveText('1');
            const uncontrolled = page.getByRole('checkbox', { name: '非制御型', exact: true });
            await expect(uncontrolled).toBeChecked();
            await uncontrolled.click();
            await expect(uncontrolled).not.toBeChecked();
            await page.getByRole('button', { name: '初期値を切替' }).click();
            await page.getByRole('button', { name: '初期値を切替' }).click();
            await expect(uncontrolled).not.toBeChecked();
            await expect(page.getByLabel('非制御通知回数')).toHaveText('1');
            await expect(page.getByRole('checkbox', { name: '初期値省略' })).not.toBeChecked();
            const required = page.getByRole('checkbox', { name: '必須', exact: true });
            expect(await required.evaluate((element: HTMLInputElement) => element.validity.valueMissing)).toBeTruthy();
            await required.click();
            expect(await required.evaluate((element: HTMLInputElement) => element.validity.valueMissing)).toBeFalsy();
            const disabled = page.getByRole('checkbox', { name: '無効', exact: true });
            await expect(disabled).toBeDisabled();
            await page.getByText('無効', { exact: true }).click({ force: true });
            await expect(page.getByLabel('無効通知回数')).toHaveText('0');
            await required.focus();
            await required.press('Tab');
            const long = page.getByRole('checkbox', { name: /^長いラベル/ });
            await expect(long).toBeFocused();
            const small = page.getByRole('checkbox', { name: '小サイズ' }).locator('..');
            const medium = page.getByRole('checkbox', { name: '標準サイズ' }).locator('..');
            expect((await small.locator('svg').boundingBox())!.height).toBeLessThan((await medium.locator('svg').boundingBox())!.height);
            await expect(medium).toHaveCSS('color', 'rgb(0, 105, 92)');
            await expect(disabled.locator('..')).toHaveCSS('color', 'rgba(0, 0, 0, 0.26)');
            for (const name of ['小サイズ', '標準サイズ']) {
                const geometry = await page.getByRole('checkbox', { name }).evaluate(element => {
                    const control = element.parentElement!.getBoundingClientRect();
                    const label = element.parentElement!.nextElementSibling!.getBoundingClientRect();
                    return Math.abs(control.y + control.height / 2 - label.y - label.height / 2);
                });
                expect(geometry).toBeLessThan(2);
            }
            const label = long.locator('..').locator('..').locator('label');
            const bounds = (await label.boundingBox())!;
            expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
            if (width === 375) expect(bounds.height).toBeGreaterThan(30);
            await expect(page.getByRole('checkbox', { name: 'ラベルなしの選択' })).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
            expect(await page.evaluate(async () => {
                document.getElementById('root')!.remove();
                const moduleUrl = '/e2e/CHCheckboxStates.tsx?import-only';
                const module = await import(moduleUrl);
                return typeof module.CheckboxStates === 'function' && document.querySelector('main, input') === null;
            })).toBeTruthy();
        });
    }
});
