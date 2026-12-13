import { test, expect } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { selectDropdownOption } from '../../e2e/dropdown';

let server: ViteDevServer;
let url: string;
test.beforeAll(async () => {
    server = await createServer({ root: fileURLToPath(new URL('../../', import.meta.url)), server: { host: '127.0.0.1', port: 0 } });
    await server.listen();
    url = server.resolvedUrls!.local[0];
});
test.afterAll(async () => { await server?.close(); });

test('CHDropdownの文字列・ReactNode選択と通知・ラベル・無効・必須を確認する', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto(`${url}e2e/chdropdown.html`);
    const normal = page.getByRole('combobox', { name: '通常', exact: false });
    await expect(normal).toHaveText('高');
    await normal.click();
    await expect(page.getByRole('option', { name: '高', exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: '中', exact: true }).getByTestId('node-label')).toHaveText('中');
    await page.getByRole('option', { name: '中', exact: true }).click();
    await expect(normal.getByTestId('node-label')).toHaveText('中');
    await expect(page.getByLabel('通知値')).toHaveText('MIDDLE');
    await expect(page.getByLabel('通知回数')).toHaveText('1');
    await selectDropdownOption(normal, '低');
    await expect(normal).toHaveText('低');
    await expect(page.getByLabel('通知値')).toHaveText('LOW');
    await expect(page.getByLabel('通知回数')).toHaveText('2');
    await page.locator('label').filter({ hasText: /^通常$/ }).click();
    await expect(normal).toBeFocused();
    const disabled = page.getByRole('combobox', { name: '無効', exact: false });
    await expect(disabled).toBeDisabled();
    await disabled.dispatchEvent('mousedown', { button: 0 });
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page.getByLabel('通知回数')).toHaveText('2');
    await page.getByRole('button', { name: '送信', exact: true }).click();
    await expect(page.getByLabel('送信回数')).toHaveText('0');
    await selectDropdownOption(page.getByRole('combobox', { name: '必須', exact: false }), '低');
    await page.getByRole('button', { name: '送信', exact: true }).click();
    await expect(page.getByLabel('送信回数')).toHaveText('1');
});
