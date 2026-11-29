import { test, expect } from './fixtures';

for (const width of [375, 1280]) {
    test(`CHDropdown状態一覧の表示・同期・操作を確認する (${width}px)`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1000 });
        const response = await page.goto('/e2e/chdropdown.html');
        expect(response!.ok()).toBeTruthy();
        const normal = page.getByRole('combobox', { name: '通常', exact: true });
        const calls = page.getByLabel('通知回数');
        await expect(normal).toHaveValue('HIGH');
        await page.getByRole('button', { name: '外部からLOW' }).click();
        await expect(normal).toHaveValue('LOW');
        await expect(calls).toHaveText('0');
        await page.getByRole('button', { name: '選択肢を切替' }).click();
        await expect(normal).toHaveValue('');
        await expect(calls).toHaveText('0');
        await page.getByRole('button', { name: '選択肢を切替' }).click();
        await expect(normal).toHaveValue('LOW');
        await normal.selectOption('HIGH');
        await expect(calls).toHaveText('1');
        await expect(page.getByLabel('通知値')).toHaveText('HIGH');
        const id = await normal.getAttribute('id');
        await page.locator(`label[for="${id}"]`).click();
        await expect(normal).toBeFocused();
        await normal.press('ArrowDown');
        await normal.press('Enter');
        await expect(normal).toHaveValue('MIDDLE');
        await expect(calls).toHaveText('2');
        await expect(page.getByLabel('通知値')).toHaveText('MIDDLE');
        await normal.press('Tab');
        await expect(page.getByRole('button', { name: '外部からLOW' })).toBeFocused();
        const disabled = page.getByRole('combobox', { name: '無効', exact: true });
        await expect(disabled).toBeDisabled();
        await disabled.evaluate(element => element.dispatchEvent(new Event('change', { bubbles: true })));
        await expect(calls).toHaveText('2');
        await expect(disabled).toHaveValue('HIGH');
        const required = page.getByRole('combobox', { name: '必須', exact: false });
        await expect(required).toHaveJSProperty('required', true);
        expect(await required.evaluate((element: HTMLSelectElement) => element.validity.valueMissing)).toBeTruthy();
        await required.selectOption('LOW');
        expect(await required.evaluate((element: HTMLSelectElement) => element.checkValidity())).toBeTruthy();
        await required.focus();
        await required.press('Tab');
        await expect(page.getByRole('combobox', { name: '長いラベルとエラー表示の確認' })).toBeFocused();
        const small = await page.getByRole('combobox', { name: '小サイズ' }).boundingBox();
        const medium = await page.getByRole('combobox', { name: '標準サイズ' }).boundingBox();
        expect(small!.height).toBeLessThan(medium!.height);
        for (const label of ['空の選択肢', '不一致値']) await expect(page.getByRole('combobox', { name: label })).toHaveValue('');
        const error = page.getByRole('combobox', { name: '長いラベルとエラー表示の確認' });
        await expect(error).toHaveAttribute('aria-invalid', 'true');
        const descriptionId = await error.getAttribute('aria-describedby');
        const helper = page.locator(`[id="${descriptionId}"]`);
        await expect(helper).toBeVisible();
        expect(await helper.evaluate(element => element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth)).toBeTruthy();
        const firstId = await page.getByRole('combobox', { name: '生成ID一つ目' }).getAttribute('id');
        const secondId = await page.getByRole('combobox', { name: '生成ID二つ目' }).getAttribute('id');
        expect(firstId).toBeTruthy();
        expect(firstId).not.toBe(secondId);
        for (const field of await page.getByRole('combobox').all()) {
            const box = await field.boundingBox();
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        expect(await page.evaluate(async () => {
            document.getElementById('root')!.remove();
            const moduleUrl = '/e2e/CHDropdownStates.tsx?import-only';
            const module = await import(moduleUrl);
            return typeof module.DropdownStates === 'function' && document.querySelector('main, select') === null;
        })).toBeTruthy();
    });
}
