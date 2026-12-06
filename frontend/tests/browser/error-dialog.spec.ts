import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

let server: ViteDevServer;
let url: string;
test.beforeAll(async () => {
    server = await createServer({ configFile: false, envFile: false, root: fileURLToPath(new URL('../..', import.meta.url)),
        plugins: [react()], optimizeDeps: { entries: ['tests/browser/error-dialog.html'] },
        resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
        server: { host: '127.0.0.1', port: 0 } });
    try {
        // Viteのlisten()はport:0を既定ポートへ補完するため、HTTPサーバーへ直接動的ポートを指定する。
        await new Promise<void>((resolve, reject) => {
            server.httpServer!.once('error', reject);
            server.httpServer!.listen(0, '127.0.0.1', resolve);
        });
        const address = server.httpServer!.address();
        if (address === null || typeof address === 'string') throw new Error('検証サーバーのポートを取得できません。');
        url = `http://127.0.0.1:${address.port}/tests/browser/error-dialog.html`;
    } catch (error) { await server.close(); throw error; }
});
test.afterAll(async () => { await server?.close(); });
test.beforeEach(async ({ page }) => { await page.goto(url); });

test('単一表示、ARIA、閉鎖の制限とフォーカスを保持する', async ({ page }) => {
    await page.getByRole('button', { name: '通常表示', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toHaveCount(1);
    await expect(dialog).toHaveAccessibleName('重大エラー');
    await expect(dialog).toHaveAccessibleDescription('保存した内容を確認できません。復旧方法を選んでください。');
    await expect(dialog.getByRole('button')).toHaveText(['再試行', '別の画面へ']);
    await page.mouse.click(5, 5);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button').first().focus();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button').last()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button').first()).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button').last()).toBeFocused();
    await expect(page.getByRole('button', { name: /閉じる|キャンセル/ })).toHaveCount(0);
});

test('非同期復旧の実行中、失敗、再試行成功を反映する', async ({ page }) => {
    await page.getByRole('button', { name: '通常表示', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: '再試行', exact: true }).click();
    await expect(dialog.getByRole('button').first()).toHaveText('実行中…');
    for (const button of await dialog.getByRole('button').all()) await expect(button).toBeDisabled();
    await expect(dialog.getByRole('status')).toContainText('再試行');
    // 背面の操作は利用者へ公開せず、ハーネスの完了通知だけをテストから発火する。
    await page.getByTestId('complete-failure').evaluate((button: HTMLButtonElement) => button.click());
    await expect(dialog.getByRole('alert')).toHaveText('接続を確認して再試行してください。');
    for (const button of await dialog.getByRole('button').all()) await expect(button).toBeEnabled();
    await dialog.getByRole('button', { name: '再試行', exact: true }).click();
    await page.getByTestId('complete-success').evaluate((button: HTMLButtonElement) => button.click());
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: '通常表示', exact: true })).toBeFocused();
});

test('既定ボタンがdocumentを再読み込みし再表示できる', async ({ page }) => {
    const before = await page.getByTestId('document-id').textContent();
    await page.getByRole('button', { name: '既定表示' }).click();
    await page.getByRole('button', { name: '再読み込み', exact: true }).click();
    await expect(page.getByTestId('document-id')).not.toHaveText(before!);
    await page.getByRole('button', { name: '既定表示' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
});

test('navigateが検証用の新しいdocumentへ遷移する', async ({ page }) => {
    const before = await page.getByTestId('document-id').textContent();
    await page.getByRole('button', { name: '通常表示', exact: true }).click();
    await page.getByRole('button', { name: '別の画面へ' }).click();
    await expect(page.getByRole('heading', { name: '遷移先の新しいdocument' })).toBeVisible();
    await expect(page.getByTestId('document-id')).not.toHaveText(before!);
    await expect(page).toHaveURL(/destination=1/);
});

for (const width of [375, 1280]) {
    test(`通常表示の配置 ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 800 });
        await page.getByRole('button', { name: '通常表示', exact: true }).click();
        const dialog = page.getByRole('alertdialog');
        const buttons = dialog.getByRole('button');
        const first = (await buttons.first().boundingBox())!;
        const last = (await buttons.last().boundingBox())!;
        const title = (await dialog.getByRole('heading').boundingBox())!;
        const body = (await dialog.locator('[id]').filter({ hasText: /^保存した内容/ }).boundingBox())!;
        expect(title.y).toBeLessThan(body.y);
        expect(body.y + body.height).toBeLessThanOrEqual(first.y);
        expect(first.x).toBeGreaterThanOrEqual(16);
        expect(last.x + last.width).toBeLessThanOrEqual(width - 16);
        expect(first.height).toBe(width === 375 ? 52 : 36);
        if (width === 375) { expect(last.y).toBeGreaterThan(first.y); expect(last.x).toBe(first.x); }
        else { expect(last.y).toBe(first.y); expect(last.x).toBeGreaterThan(first.x); }
        await buttons.first().focus();
        await page.keyboard.press('Tab');
        await expect(buttons.last()).toBeFocused();
        await page.screenshot({ path: testInfo.outputPath(`normal-${width}.png`) });
    });
}

test('小さな画面で長文と多数操作の最後まで到達できる', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 480 });
    await page.getByRole('button', { name: '長文表示' }).click();
    const dialog = page.getByRole('alertdialog');
    const buttons = dialog.getByRole('button');
    await buttons.first().focus();
    for (let index = 1; index < 8; index++) await page.keyboard.press('Tab');
    await expect(buttons.last()).toBeFocused();
    await expect(buttons.last()).toBeInViewport();
    const box = (await buttons.last().boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(16);
    expect(box.x + box.width).toBeLessThanOrEqual(359);
    expect(box.height).toBeGreaterThanOrEqual(52);
    await page.screenshot({ path: testInfo.outputPath('long-mobile.png') });
    await buttons.last().click();
    await expect(dialog).toHaveCount(0);
});
