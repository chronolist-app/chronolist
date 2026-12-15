import type { Locator, Page, Request } from '@playwright/test';
import { test, expect, requestFromBrowser } from './fixtures';

/** 実 API に検証ブロックを登録する。 */
async function register(page: Page, api: string, path: string, data: unknown) {
    const result = await page.evaluate(async ({ api, path, data }) => {
        const csrf = await fetch(`${api}/api/csrf`, { credentials: 'include' });
        const { token, headerName } = await csrf.json();
        const response = await fetch(`${api}/api/timeblocking/${path}/register`, {
            method: 'PUT', credentials: 'include',
            headers: { 'Content-Type': 'application/json', [headerName]: token },
            body: JSON.stringify(data),
        });
        return { ok: response.ok, id: await response.json() };
    }, { api, path, data });
    expect(result.ok).toBeTruthy();
    return result.id as number;
}

/** ドラッグ開始だけ行い、領域内外の表示を途中で検証できるようにする。 */
async function startDrag(page: Page, source: Locator) {
    const rect = (await source.boundingBox())!;
    await page.mouse.move(rect.x + 6, rect.y + 6);
    await page.mouse.down();
    await page.mouse.move(rect.x + 26, rect.y + 26, { steps: 5 });
}

/** 領域の中央へポインターを移す。 */
async function moveTo(page: Page, target: Locator) {
    const rect = (await target.boundingBox())!;
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 12 });
}

test.describe('ドラッグしたブロックをゴミ箱で完全削除する', () => {
    let ids: { hold: number; placed: number; template: number };
    let mutations: Request[];
    let errors: Error[] = [];

    test.beforeEach(async ({ page, account, environment }) => {
        void account;
        errors = [];
        page.on('pageerror', error => errors.push(error));
        const loaded = page.waitForResponse(response => response.url().includes('/timeTable/getByDate/') && response.ok());
        await page.goto('/timeblocking?date=2026-01-15');
        const table = await (await loaded).json();
        const common = { width: 30, color: 'GRAY', tasks: [], startAt: null, timeTableId: null, status: 'HOLD' };
        ids = {
            hold: await register(page, environment.apiBaseURL, 'timeBlock', { ...common, title: '削除用HOLD' }),
            placed: await register(page, environment.apiBaseURL, 'timeBlock', {
                ...common, title: '削除用配置済み', status: 'PLACED', timeTableId: table.id, startAt: '01:00',
            }),
            template: await register(page, environment.apiBaseURL, 'templateBlock', { title: '削除用テンプレート', width: 30, color: 'BLUE' }),
        };
        await page.reload();
        for (const title of ['削除用HOLD', '削除用配置済み', '削除用テンプレート']) {
            await expect(page.getByText(title, { exact: true })).toBeVisible();
        }
        mutations = [];
        page.on('request', request => {
            if (/\/timeblocking\//.test(request.url()) && ['PUT', 'POST', 'DELETE', 'PATCH'].includes(request.method())) mutations.push(request);
        });
    });

    test.afterEach(() => {
        expect(errors, '想定外のページ例外がない').toEqual([]);
    });

    for (const kind of ['hold', 'placed', 'template'] as const) {
        test(`${kind} は強調表示されたゴミ箱への単一 DELETE で消え再読込後も復活しない`, async ({ page, environment }, testInfo) => {
            const titles = { hold: '削除用HOLD', placed: '削除用配置済み', template: '削除用テンプレート' };
            const trash = page.getByRole('region', { name: 'ブロックのゴミ箱' });
            await expect(trash).toHaveCount(0);
            const layout = await page.getByLabel('HOLDブロック').boundingBox();
            await startDrag(page, page.getByText(titles[kind], { exact: true }));
            await expect(trash).toBeVisible();
            await expect(trash).toHaveCSS('border-top-style', 'dashed');
            if (kind === 'hold') await page.screenshot({ path: testInfo.outputPath('trash-dragging.png') });
            expect(await page.getByLabel('HOLDブロック').boundingBox()).toEqual(layout);
            await moveTo(page, trash);
            await expect(trash).toContainText('ドロップして削除');
            await expect(trash).toContainText('確認なしで完全削除');
            await expect(trash).toHaveCSS('border-top-style', 'solid');
            if (kind === 'hold') await page.screenshot({ path: testInfo.outputPath('trash-over.png') });
            await page.mouse.move(10, 80, { steps: 10 });
            await expect(trash).toContainText('ゴミ箱へドロップ');
            await expect(trash).toHaveCSS('border-top-style', 'dashed');
            await moveTo(page, trash);
            const deleted = page.waitForResponse(response => response.request().method() === 'DELETE');
            await page.mouse.up();
            expect((await deleted).ok()).toBeTruthy();
            await expect(page.getByText(titles[kind], { exact: true })).toHaveCount(0);
            await expect(trash).toHaveCount(0);
            await expect(page.getByRole('dialog')).toHaveCount(0);
            expect(mutations).toHaveLength(1);
            expect(mutations[0].method()).toBe('DELETE');
            expect(mutations[0].url()).toContain(kind === 'template' ? '/templateBlock/delete' : '/timeBlock/delete');
            expect(mutations[0].postDataJSON()).toEqual({ id: ids[kind] });
            for (const other of ['hold', 'placed', 'template'] as const) {
                if (other !== kind) await expect(page.getByText(titles[other], { exact: true })).toBeVisible();
            }
            await page.reload();
            await expect(page.getByRole('button', { name: 'タイムブロックを追加', exact: true })).toBeVisible();
            const list = await requestFromBrowser(page, environment.apiBaseURL,
                kind === 'template' ? '/timeblocking/templateBlock/getAll' : '/timeblocking/timeTable/getByDate/2026-01-15');
            expect(list.ok).toBeTruthy();
            await expect(page.getByText(titles[kind], { exact: true })).toHaveCount(0);
            for (const other of ['hold', 'placed', 'template'] as const) {
                if (other !== kind) await expect(page.getByText(titles[other], { exact: true })).toBeVisible();
            }
        });
    }

    test('DELETE 保留・失敗では対象を保持して操作を解除し例外を上位へ伝える', async ({ page }) => {
        let release!: () => void;
        const pending = new Promise<void>(resolve => { release = resolve; });
        await page.route('**/timeBlock/delete', async route => {
            await pending;
            await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
        });
        const source = page.getByText('削除用HOLD', { exact: true });
        await startDrag(page, source);
        await moveTo(page, page.getByRole('region', { name: 'ブロックのゴミ箱' }));
        await page.mouse.up();
        await expect(page.locator('[aria-label="ブロックを保存中"]')).toBeVisible();
        await expect(source).toBeVisible();
        expect(mutations).toHaveLength(1);
        release();
        await expect(page.locator('[aria-label="ブロックを保存中"]')).toBeHidden();
        await expect.poll(() => errors.length).toBe(1);
        expect(errors[0].message).toMatch(/500|API/);
        errors = [];
        await expect(source).toBeVisible();
        await expect(page.locator('.notistack-MuiContent, .MuiAlert-root')).toHaveCount(0);
        await startDrag(page, source);
        await expect(page.getByRole('region', { name: 'ブロックのゴミ箱' })).toBeVisible();
        await page.keyboard.press('Escape');
        await page.mouse.up();
        await expect(page.getByRole('region', { name: 'ブロックのゴミ箱' })).toHaveCount(0);
        expect(mutations).toHaveLength(1);
    });

    for (const action of ['cancel', 'outside', 'place'] as const) {
        test(`ゴミ箱から退出して ${action} しても DELETE しない`, async ({ page }) => {
            const trash = page.getByRole('region', { name: 'ブロックのゴミ箱' });
            await startDrag(page, page.getByText('削除用HOLD', { exact: true }));
            await moveTo(page, trash);
            await expect(trash).toContainText('ドロップして削除');
            if (action === 'cancel') await page.keyboard.press('Escape');
            else await page.mouse.move(action === 'place' ? 300 : 10, action === 'place' ? 350 : 80, { steps: 15 });
            const saved = action === 'place' ? page.waitForResponse(response => response.url().endsWith('/timeBlock/update')) : null;
            await page.mouse.up();
            if (saved) expect((await saved).ok()).toBeTruthy();
            await expect(trash).toHaveCount(0);
            expect(mutations.filter(request => request.method() === 'DELETE')).toHaveLength(0);
            if (action === 'place') {
                expect(mutations).toHaveLength(1);
                expect(mutations[0].postDataJSON()).toMatchObject({ id: ids.hold, status: 'PLACED' });
                await expect(page.getByLabel('HOLDブロック').getByText('削除用HOLD', { exact: true })).toHaveCount(0);
            } else {
                expect(mutations).toHaveLength(0);
                await expect(page.getByLabel('HOLDブロック').getByText('削除用HOLD', { exact: true })).toBeVisible();
            }
        });
    }

    test('既存の配置済み移動と幅変更は位置・大きさを保存して DELETE しない', async ({ page }) => {
        const source = page.locator('[aria-roledescription="draggable"]').getByText('削除用配置済み', { exact: true });
        const before = (await source.locator('..').boundingBox())!;
        await startDrag(page, source);
        await page.mouse.move(300, 400, { steps: 15 });
        const moved = page.waitForResponse(response => response.url().endsWith('/timeBlock/update'));
        await page.mouse.up();
        expect((await moved).ok()).toBeTruthy();
        await expect.poll(async () => (await source.locator('..').boundingBox())!.y).not.toBe(before.y);
        const height = (await source.locator('..').boundingBox())!.height;
        await source.dblclick();
        const width = page.getByLabel('幅（分）', { exact: true });
        await width.fill('60');
        const resized = page.waitForResponse(response => response.url().endsWith('/timeBlock/update') && response.request().postDataJSON().width === 60);
        await width.press('Enter');
        expect((await resized).ok()).toBeTruthy();
        await page.locator('.MuiModal-backdrop').click({ position: { x: 5, y: 5 } });
        await expect(width).toHaveCount(0);
        await expect.poll(async () => (await source.locator('..').boundingBox())!.height).toBeGreaterThan(height);
        expect(mutations).toHaveLength(2);
        expect(mutations.every(request => request.method() !== 'DELETE')).toBeTruthy();
        await page.reload();
        await expect(source).toBeVisible();
        await source.dblclick();
        await expect(page.getByLabel('幅（分）', { exact: true })).toHaveValue('60');
    });
});
