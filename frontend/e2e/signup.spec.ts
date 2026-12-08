import { test, expect } from './fixtures';

for (const width of [375, 1280]) {
    test(`登録入力の検証・独立した表示切替・ログイン導線 (${width}px)`, async ({ page, environment }) => {
        await page.setViewportSize({ width, height: 1000 });
        await page.goto('/signup');
        const loginId = page.getByLabel('ログインID', { exact: true });
        const password = page.getByLabel('パスワード', { exact: true });
        const confirmation = page.getByLabel('パスワード（確認用）', { exact: true });
        const logo = await page.getByRole('button', { name: 'LogoImage', exact: true }).boundingBox();
        const loginLink = await page.getByRole('link', { name: 'ログイン', exact: true }).boundingBox();
        expect(logo).not.toBeNull();
        expect(loginLink).not.toBeNull();
        expect(Math.abs((logo!.y + loginLink!.y + loginLink!.height) / 2 - 500)).toBeLessThanOrEqual(1);
        let requests = 0;
        page.on('request', request => {
            if (request.url().endsWith('/api/signup') && request.method() === 'POST') requests++;
        });
        await page.getByRole('button', { name: '新規登録', exact: true }).click();
        for (const [field, message] of [
            [loginId, 'ログインIDを入力してください'],
            [password, 'パスワードを入力してください'],
            [confirmation, 'パスワード（確認用）を入力してください'],
        ] as const) {
            await expect(field).toHaveAttribute('aria-invalid', 'true');
            await expect(field.locator('xpath=..').locator('fieldset')).toHaveCSS('border-color', 'rgb(211, 47, 47)');
            const description = await field.getAttribute('aria-describedby');
            await expect(page.locator(`[id="${description}"]`)).toHaveText(message);
        }
        await loginId.fill('signupuser');
        await password.fill(' A12345 ');
        await confirmation.fill('A12345');
        await page.getByRole('button', { name: '新規登録', exact: true }).click();
        await expect(page.getByText('パスワードが一致しません', { exact: true })).toBeVisible();
        expect(requests).toBe(0);

        await page.getByRole('button', { name: 'パスワードを表示する', exact: true }).click();
        await expect(password).toHaveAttribute('type', 'text');
        await expect(confirmation).toHaveAttribute('type', 'password');
        await page.getByRole('button', { name: 'パスワード（確認用）を表示する', exact: true }).click();
        await expect(confirmation).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: 'パスワードを非表示にする', exact: true }).click();
        await expect(password).toHaveAttribute('type', 'password');
        await expect(confirmation).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: 'パスワード（確認用）を非表示にする', exact: true }).click();
        await expect(confirmation).toHaveAttribute('type', 'password');
        await expect(password).toHaveValue(' A12345 ');
        await expect(confirmation).toHaveValue('A12345');

        // 末尾ボタンの幅を含む入力欄全体で整列を検証する。
        const boxes = await Promise.all([loginId, password, confirmation].map(field =>
            field.locator('xpath=ancestor::*[contains(@class,"MuiFormControl-root")]').boundingBox()));
        for (const box of boxes) {
            expect(box).not.toBeNull();
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(width);
            expect(Math.abs(box!.x - boxes[0]!.x)).toBeLessThanOrEqual(1);
            expect(Math.abs(box!.width - boxes[0]!.width)).toBeLessThanOrEqual(1);
        }
        expect(Math.abs(boxes[0]!.x + boxes[0]!.width / 2 - width / 2)).toBeLessThanOrEqual(1);
        await page.getByRole('link', { name: 'ログイン', exact: true }).click();
        await expect(page).toHaveURL(`${environment.baseURL}/login`);
    });
}
