import { test, expect, requestFromBrowser } from './fixtures';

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

test.describe('TimeBlocking', () => {
    for (const width of [375, 1280]) {
        test(`削除の保存・待機・失敗と再試行 (${width}px)`, async ({ page, account, environment }) => {
            void account;
            await page.setViewportSize({ width, height: 1000 });
            // 登録と取得は実APIを通し、失敗・遅延だけDELETEへ注入する。
            const blockId = await page.evaluate(async apiBaseURL => {
                const csrf = await fetch(`${apiBaseURL}/api/csrf`, { credentials: 'include' });
                const { token, headerName } = await csrf.json();
                const put = async (path: string, data: unknown) => {
                    const response = await fetch(`${apiBaseURL}/api/timeblocking/${path}`, {
                        method: 'PUT', credentials: 'include',
                        headers: { 'Content-Type': 'application/json', [headerName]: token }, body: JSON.stringify(data),
                    });
                    if (!response.ok) throw new Error(`準備API失敗: ${response.status}`);
                    return response.json();
                };
                const id = await put('timeBlock/register', { timeTableId: null, title: '削除確認ブロック', status: 'HOLD', width: 30, startAt: null, tasks: [], color: 'BLUE' });
                for (const title of ['削除対象', '残すタスク', '再試行対象']) await put('timeBlockTask/register', { timeBlockId: id, title });
                return id as number;
            }, environment.apiBaseURL);
            const open = async () => {
                await page.getByRole('heading', { name: '削除確認ブロック', exact: true }).dblclick();
                await expect(page.getByRole('checkbox', { name: '削除対象を削除', exact: true })).toBeVisible();
            };
            await page.goto('/timeblocking?date=2026-01-15');
            await open();
            const target = page.getByRole('checkbox', { name: '削除対象を削除', exact: true });
            const list = page.getByRole('list').filter({ has: target });
            const geometry = await target.evaluate(element => {
                const row = element.closest('li')!;
                const control = element.parentElement!.getBoundingClientRect();
                const text = row.lastElementChild!.getBoundingClientRect();
                const icon = row.querySelector('svg')!.getBoundingClientRect();
                const rowRect = row.getBoundingClientRect();
                return { controlWidth: control.width, controlHeight: control.height, iconWidth: icon.width, iconHeight: icon.height,
                    left: control.x - rowRect.x, gap: text.x - control.right, centerDifference: Math.abs(control.y + control.height / 2 - text.y - text.height / 2) };
            });
            await test.info().attach(`task-layout-${width}.json`, { body: JSON.stringify(geometry), contentType: 'application/json' });
            expect(geometry.centerDifference).toBeLessThan(2);
            expect(geometry.iconWidth).toBe(24);
            expect(geometry.iconHeight).toBe(24);
            expect(geometry.controlWidth).toBe(42);
            expect(geometry.controlHeight).toBe(42);
            expect(geometry.left).toBe(16);
            expect(geometry.gap).toBe(0);
            const deleteURL = `${environment.apiBaseURL}/api/timeblocking/timeBlockTask/delete`;
            let release!: () => void;
            const gate = new Promise<void>(resolve => { release = resolve; });
            let calls = 0;
            const holdDelete = async (route: import('@playwright/test').Route) => {
                if (route.request().method() !== 'DELETE') return route.continue();
                calls++;
                await gate;
                await route.continue();
            };
            await page.route(deleteURL, holdDelete);
            const deleted = page.waitForResponse(response => response.url() === deleteURL && response.request().method() === 'DELETE');
            try {
                await target.focus();
                await target.press('Space');
                await expect(list).toHaveAttribute('aria-busy', 'true');
                await expect(target).not.toBeChecked();
                for (const checkbox of await list.getByRole('checkbox').all()) await expect(checkbox).toBeDisabled();
                await expect(list.getByRole('button', { name: 'タスクを追加' })).toBeDisabled();
                await target.dispatchEvent('click');
                await expect.poll(() => calls).toBe(1);
                await expect(page.getByRole('checkbox', { name: '残すタスクを削除', exact: true })).toBeVisible();
            } finally {
                release();
            }
            expect((await deleted).status()).toBe(204);
            await expect(target).toHaveCount(0);
            await page.unroute(deleteURL, holdDelete);
            expect(calls).toBe(1);
            const remaining = page.getByRole('checkbox', { name: '残すタスクを削除', exact: true });
            await expect(remaining).toBeEnabled();
            const retry = page.getByRole('checkbox', { name: '再試行対象を削除', exact: true });
            await page.route(deleteURL, route => route.request().method() === 'DELETE'
                ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) : route.continue());
            await retry.press('Space');
            await expect(page.getByRole('alert')).toHaveText('タスクを保存できませんでした。保存済みの内容を表示しています。');
            await expect(retry).toBeEnabled();
            await expect(retry).not.toBeChecked();
            const retryList = page.getByRole('list').filter({ has: retry });
            await expect(retryList).toHaveAttribute('aria-busy', 'false');
            await expect(retryList.getByRole('button', { name: 'タスクを追加' })).toBeEnabled();
            await page.unroute(deleteURL);
            const retried = page.waitForResponse(response => response.url() === deleteURL && response.request().method() === 'DELETE');
            await retry.press('Space');
            expect((await retried).status()).toBe(204);
            await expect(retry).toHaveCount(0);
            await expect(page.getByRole('alert')).toHaveCount(0);
            await page.reload();
            await page.getByRole('heading', { name: '削除確認ブロック', exact: true }).dblclick();
            await expect(remaining).toBeVisible();
            await expect(target).toHaveCount(0);
            await expect(retry).toHaveCount(0);
            const blocks = await requestFromBrowser(page, environment.apiBaseURL, '/timeblocking/timeBlock/getHoldBlocks');
            expect(blocks.ok).toBeTruthy();
            expect((blocks.body as { id: number; tasks: { title: string }[] }[]).find(block => block.id === blockId)?.tasks)
                .toEqual([expect.objectContaining({ title: '残すタスク' })]);
        });
    }
});
