import { test, expect } from './fixtures';

// 実APIの正常系とは分け、通常は再現しづらい通信障害だけを注入するUI検証。
for (const [failure, message] of [
    ['network', '通信に失敗しました。接続状況を確認して、再度お試しください'],
    ['server', '登録処理でエラーが発生しました。しばらくしてから再度お試しください'],
] as const) {
    test(`登録時の${failure}障害をSnackbarで通知する`, async ({ page, environment }) => {
        await page.goto('/signup');
        await page.route(`${environment.apiBaseURL}/api/signup`, async route => {
            if (route.request().method() !== 'POST') return route.continue();
            if (failure === 'network') await route.abort('failed');
            else await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
        });
        await page.getByLabel('ログインID', { exact: true }).fill('signupuser');
        await page.getByLabel('パスワード', { exact: true }).fill('Password123');
        await page.getByLabel('パスワード（確認用）', { exact: true }).fill('Password123');
        await page.getByRole('button', { name: '新規登録', exact: true }).click();
        await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
        await expect(page).toHaveURL(`${environment.baseURL}/signup`);
    });
}
