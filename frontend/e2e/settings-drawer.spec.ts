import { test, expect } from './fixtures';

for (const width of [1280, 390]) {
    test(`設定トップの開閉と本人表示・ログアウト ${width}px`, async ({ page, account, environment }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/todolist');
        const open = () => page.getByRole('button', { name: '設定', exact: true }).click();
        const panel = page.getByRole('dialog', { name: '設定' });
        await open();
        await expect(panel.getByText(account.loginId, { exact: true })).toBeVisible();
        await expect(panel).toHaveCSS('width', width === 1280 ? '360px' : '312px');
        await expect.poll(async () => (await panel.boundingBox())?.x).toBe(width - (width === 1280 ? 360 : 312));
        await panel.getByRole('button', { name: '閉じる' }).click();
        await expect(panel).toBeHidden();
        await open();
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await open();
        await page.locator('.MuiBackdrop-root').click({ position: { x: 5, y: 400 } });
        await expect(panel).toBeHidden();
        await open();
        const loggedOut = page.waitForResponse(r => r.url() === `${environment.apiBaseURL}/api/logout` && r.request().method() === 'POST');
        await panel.getByRole('button', { name: 'ログアウト', exact: true }).click();
        expect((await loggedOut).ok()).toBeTruthy();
        await expect(page).toHaveURL(`${environment.baseURL}/`);
    });
}

test('本人取得の読込中と失敗時にもログアウトできる', async ({ page, account, environment }) => {
    void account;
    await page.goto('/todolist');
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/me', async route => {
        await pending;
        await route.fulfill({ status: 500, json: {} });
    });
    await page.getByRole('button', { name: '設定', exact: true }).click();
    const panel = page.getByRole('dialog', { name: '設定' });
    await expect(panel.getByRole('status', { name: 'ユーザー情報を読み込み中' })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'ログアウト' })).toBeEnabled();
    release();
    await expect(panel.getByText('ユーザー情報を取得できませんでした')).toBeVisible();
    await panel.getByRole('button', { name: 'ログアウト' }).click();
    await expect(page).toHaveURL(`${environment.baseURL}/`);
});

test('開くたびに一度取得し閉じた回の遅延応答を破棄する', async ({ page, account }) => {
    void account;
    await page.goto('/todolist');
    let requests = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let finish!: () => void;
    const finished = new Promise<void>(resolve => { finish = resolve; });
    await page.route('**/api/me', async route => {
        requests++;
        if (requests === 1) {
            await pending;
            try { await route.fulfill({ json: { loginId: 'olduser' } }); } finally { finish(); }
        } else {
            await route.fulfill({ json: { loginId: 'newuser' } });
        }
    });
    const open = () => page.getByRole('button', { name: '設定', exact: true }).click();
    const panel = page.getByRole('dialog', { name: '設定' });
    expect(requests).toBe(0);
    await open();
    await expect.poll(() => requests).toBe(1);
    await panel.getByRole('button', { name: '閉じる' }).click();
    await expect(panel).toBeHidden();
    await open();
    await expect(panel.getByText('newuser', { exact: true })).toBeVisible();
    release();
    await finished;
    await expect(panel.getByText('newuser', { exact: true })).toBeVisible();
    await expect(panel.getByText('olduser', { exact: true })).toHaveCount(0);
    expect(requests).toBe(2);
});
