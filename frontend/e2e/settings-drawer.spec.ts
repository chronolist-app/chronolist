import { test, expect } from './fixtures';

for (const failure of [false, true]) {
    test(`アプリ情報の往復と別タブ・本人取得維持 失敗=${failure}`, async ({ page, account }) => {
        void account;
        await page.goto('/todolist');
        let requests = 0;
        await page.route('**/api/me', async route => {
            requests++;
            await route.fulfill({ status: failure ? 500 : 200, json: { loginId: 'settingsuser' } });
        });
        const initialURL = page.url();
        const historyLength = await page.evaluate(() => history.length);
        await page.getByRole('button', { name: '設定', exact: true }).click();
        const panel = page.getByRole('dialog', { name: '設定' });
        await expect(panel.getByText(failure ? 'ユーザー情報を取得できませんでした' : 'settingsuser', { exact: true })).toBeVisible();
        for (let i = 0; i < 2; i++) {
            await panel.getByRole('button', { name: 'アプリ情報', exact: true }).click();
            await expect(panel.getByRole('heading', { name: 'アプリ情報' })).toBeVisible();
            await expect(panel.getByRole('img', { name: 'Chronolist ロゴ' })).toBeVisible();
            const divider = panel.getByRole('separator');
            await expect(divider).toHaveText('Developers');
            for (const side of ['::before', '::after']) {
                const line = await divider.evaluate((element, pseudo) => {
                    const style = getComputedStyle(element, pseudo);
                    return { width: parseFloat(style.width), color: style.borderTopColor };
                }, side);
                expect(line.width).toBeGreaterThan(0);
                expect(line.color).toBe('rgba(255, 255, 255, 0.3)');
            }
            for (const text of ['magu1436', 'konoma1103', 'milk0924', '© Chronolist']) {
                await expect(panel.getByText(text, { exact: true })).toBeVisible();
            }
            const popupPromise = page.waitForEvent('popup');
            await panel.getByRole('link', { name: 'GitHub' }).click();
            const popup = await popupPromise;
            await expect(popup).toHaveURL('https://github.com/chronolist-app/chronolist');
            await popup.close();
            await expect(panel.getByRole('heading', { name: 'アプリ情報' })).toBeVisible();
            await panel.getByRole('button', { name: '戻る' }).click();
        }
        expect(requests).toBe(1);
        expect(page.url()).toBe(initialURL);
        expect(await page.evaluate(() => history.length)).toBe(historyLength);
    });
}

for (const operation of ['close', 'backdrop', 'escape']) {
    test(`アプリ情報から閉じて再表示するとトップ ${operation}`, async ({ page, account }) => {
        await page.goto('/todolist');
        const open = () => page.getByRole('button', { name: '設定', exact: true }).click();
        const panel = page.getByRole('dialog', { name: '設定' });
        await open();
        await panel.getByRole('button', { name: 'アプリ情報', exact: true }).click();
        await expect(panel.getByRole('heading', { name: 'アプリ情報' })).toBeVisible();
        if (operation === 'close') await panel.getByRole('button', { name: '閉じる' }).click();
        else if (operation === 'escape') {
            await expect(panel.getByRole('button', { name: '戻る' })).toBeFocused();
            await page.keyboard.press('Escape');
        }
        else await page.locator('.MuiBackdrop-root').click({ position: { x: 5, y: 400 } });
        await expect(panel).toBeHidden();
        await open();
        await expect(panel.getByText(account.loginId, { exact: true })).toBeVisible();
        await expect(panel.getByRole('button', { name: 'アプリ情報', exact: true })).toBeVisible();
        await expect(panel.getByRole('button', { name: '戻る' })).toHaveCount(0);
    });
}

for (const width of [1280, 390]) {
    test(`設定トップの開閉と本人表示・ログアウト ${width}px`, async ({ page, account, environment }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/todolist');
        const open = () => page.getByRole('button', { name: '設定', exact: true }).click();
        const panel = page.getByRole('dialog', { name: '設定' });
        await open();
        await expect(panel.getByText(account.loginId, { exact: true })).toBeVisible();
        await expect(panel).toHaveCSS('width', width === 1280 ? '360px' : '312px');
        const logout = panel.getByRole('button', { name: 'ログアウト', exact: true });
        await expect(logout).toHaveCSS('background-color', 'rgb(125, 211, 252)');
        await expect(logout).toHaveCSS('color', 'rgb(15, 23, 42)');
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
        await logout.click();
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
