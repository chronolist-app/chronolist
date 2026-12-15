import { test, expect } from './fixtures';
import { isViteDevelopmentResponse } from './vite-environment';

for (const width of [375, 1280]) {
    test(`パスワード欄のラベル・表示切替・無効と参照状態 (${width}px)`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1000 });
        const harness = await page.goto('/e2e/chtextfield.html');
        const vite = await page.evaluate(async () => {
            const response = await fetch('/@vite/client');
            return { status: response.status, contentType: response.headers.get('content-type') ?? '' };
        });
        test.skip(!isViteDevelopmentResponse(vite.status, vite.contentType),
            '状態一覧はVite開発環境でのみ公開する');
        expect(harness?.ok(), '開発用Viteでは状態HTMLが存在する').toBeTruthy();
        const region = page.getByRole('region', { name: 'パスワード入力の状態一覧' });
        const secret = region.getByLabel('秘密', { exact: true });
        const omitted = region.getByLabel('ラベル省略', { exact: true });
        const empty = region.getByLabel('空のラベル', { exact: true });
        const jsx = region.getByLabel('JSXラベル', { exact: true });
        const reveal = region.getByRole('button', { name: '秘密を表示する', exact: true });
        await expect(secret).toHaveAttribute('type', 'password');
        await secret.fill(' Password123 ');
        await reveal.click();
        await expect(secret).toBeFocused();
        await expect(secret).toHaveAttribute('type', 'text');
        await expect(secret).toHaveValue(' Password123 ');
        for (const field of [omitted, empty, jsx]) {
            await expect(field).toHaveAttribute('type', 'password');
            const id = await field.getAttribute('id');
            // 操作名は切替で変わるため、入力欄との関連付けで同じボタンを追跡する。
            const button = region.getByRole('button')
                .and(region.locator(`[aria-controls="${id}"]`));
            await expect(button).toHaveAccessibleName('パスワードを表示する');
            await button.focus();
            await page.keyboard.press('Space');
            await expect(field).toHaveAttribute('type', 'text');
            await expect(button).toHaveAccessibleName('パスワードを非表示にする');
            await page.keyboard.press('Enter');
            await expect(field).toHaveAttribute('type', 'password');
        }
        const disabled = region.getByLabel('無効な秘密', { exact: true });
        await expect(disabled).toBeDisabled();
        await expect(region.getByRole('button', { name: '無効な秘密を表示する' })).toBeDisabled();
        const readOnly = region.getByLabel('参照する秘密', { exact: true });
        await expect(readOnly).not.toBeEditable();
        await region.getByRole('button', { name: '参照する秘密を表示する' }).click();
        await expect(readOnly).toHaveAttribute('type', 'text');
        await expect(readOnly).toHaveValue('Password123');
        await expect(readOnly).not.toBeEditable();
        await region.getByRole('button', { name: '秘密を非表示にする', exact: true }).click();
        await expect(secret).toHaveAttribute('type', 'password');
        await expect(secret).toHaveValue(' Password123 ');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    });
}
