import { test, expect, requestFromBrowser } from './fixtures';
import { isViteDevelopmentResponse } from './vite-environment';
import type { Locator } from '@playwright/test';

/** MUIの各セクションをキーボードで置き換える。 */
async function enterDate(group: Locator, text: string) {
    const [month, day, year] = text.split('/');
    for (const [name, value] of [['Month', month], ['Day', day], ['Year', year]]) {
        const section = group.getByRole('spinbutton', { name, exact: true });
        await section.click();
        await section.pressSequentially(value);
    }
}

test.describe('状態一覧', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 1000 });
        const response = await page.goto('/e2e/chdatepicker.html');
        expect(response).not.toBeNull();
        const vite = await page.evaluate(async () => {
            const response = await fetch('/@vite/client');
            return { status: response.status, contentType: response.headers.get('content-type') ?? '' };
        });
        test.skip(!isViteDevelopmentResponse(vite.status, vite.contentType), '状態一覧は開発用Viteでのみ配信する');
        expect(response!.ok()).toBeTruthy();
    });

    test('選択確定 desktopは明示選択と同日を通知し再編集できる', async ({ page }) => {
        const field = page.getByRole('group', { name: '選択確定', exact: true });
        const open = field.getByRole('button', { name: /Choose date/ });
        const dialog = page.getByRole('dialog');
        const count = page.getByRole('status', { name: '選択確定回数', includeHidden: true });
        await open.click();
        await dialog.getByRole('button', { name: 'Next month' }).click();
        await dialog.getByRole('button', { name: 'Previous month' }).click();
        await dialog.getByRole('button', { name: /switch to year view/ }).click();
        await dialog.getByRole('radio', { name: '2026', exact: true }).click();
        await page.keyboard.press('Escape');
        await expect(count).toHaveText('0');
        for (const [index, key] of ['click', 'Enter', 'Space'].entries()) {
            await open.click();
            const day = dialog.getByRole('gridcell', { name: '19', exact: true });
            if (key === 'click') await day.click();
            else { await day.focus(); await page.keyboard.press(key); }
            await expect(count).toHaveText(String(index + 1));
            await expect(open).toBeFocused();
            await page.getByRole('button', { name: '選択確定の次', exact: true }).focus();
            await expect(page.getByRole('status', { name: '選択編集回数' })).toHaveText('0');
        }
        await expect(page.getByRole('status', { name: '選択確定値' })).toHaveText('2026-1-19,2026-1-19,2026-1-19');
        await enterDate(field, '01/21/2026');
        await page.keyboard.press('Enter');
        await expect(page.getByRole('status', { name: '選択編集回数' })).toHaveText('1');
        await expect(count).toHaveText('3');
    });

    test('選択確定 mobileはOKだけ通知しcancelでdraftを復元する', async ({ browser, baseURL }) => {
        const context = await browser.newContext({ baseURL, viewport: { width: 375, height: 1000 }, hasTouch: true, isMobile: true });
        const page = await context.newPage();
        await page.goto('/e2e/chdatepicker.html');
        const field = page.getByRole('group', { name: '選択確定', exact: true });
        const open = field.getByRole('button', { name: /Choose date/ });
        const dialog = page.getByRole('dialog');
        const count = page.getByRole('status', { name: '選択確定回数', includeHidden: true });
        await open.click();
        await dialog.getByRole('gridcell', { name: '19', exact: true }).click();
        await expect(count).toHaveText('0');
        await dialog.getByRole('button', { name: 'OK', exact: true }).click();
        await expect(count).toHaveText('1');
        await expect(open).toBeFocused();
        await enterDate(field, '01/21/2026');
        await open.click();
        await dialog.getByRole('gridcell', { name: '20', exact: true }).click();
        await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(page.getByRole('status', { name: '選択draft' })).toHaveText('21');
        await expect(count).toHaveText('1');
        await expect(open).toBeFocused();
        await page.getByRole('button', { name: '選択確定の次', exact: true }).focus();
        await expect(page.getByRole('status', { name: '選択編集回数' })).toHaveText('1');
        await context.close();
    });

    test('編集確定は最新値を一度通知しカレンダー内部では通知しない', async ({ page }) => {
        const field = page.getByRole('group', { name: '編集確定', exact: true });
        const first = field.getByRole('spinbutton').first();
        const count = page.getByRole('status', { name: '編集確定回数' });
        const value = page.getByRole('status', { name: '編集確定値' });
        await expect(first).toBeFocused();
        await enterDate(field, '01/17/2026');
        await page.keyboard.press('Enter');
        await expect(count).toHaveText('1');
        await expect(value).toHaveText('2026-1-17');
        await page.getByRole('button', { name: '編集確定の次', exact: true }).focus();
        await expect(count).toHaveText('1');
        await first.focus();
        await page.keyboard.press('Escape');
        await expect(count).toHaveText('2');
        await page.getByRole('button', { name: '編集確定の次', exact: true }).focus();
        await expect(count).toHaveText('2');
        const open = field.getByRole('button', { name: /Choose date/ });
        await open.click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('gridcell', { name: '18', exact: true }).focus();
        await page.keyboard.press('ArrowRight');
        await expect(count).toHaveText('2');
        await page.keyboard.press('Escape');
        await expect(open).toBeFocused();
        await expect(count).toHaveText('2');
        await open.click();
        await dialog.getByRole('gridcell', { name: '18', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(open).toBeFocused();
        await expect(count).toHaveText('2');
        await open.click();
        await dialog.getByRole('gridcell', { name: '19', exact: true }).click();
        await expect(open).toBeFocused();
        await expect(count).toHaveText('2');
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: '編集確定の次', exact: true })).toBeFocused();
        await expect(count).toHaveText('3');
        await expect(value).toHaveText('2026-1-17,2026-1-17,2026-1-19');
        const day = field.getByRole('spinbutton', { name: 'Day', exact: true });
        await day.click();
        await day.press('Backspace');
        await expect(day).toHaveText('DD');
        await page.keyboard.press('Enter');
        await expect(count).toHaveText('4');
        await expect(value).toHaveText('2026-1-17,2026-1-17,2026-1-19,空');
        await enterDate(field, '02/31/2026');
        await page.keyboard.press('Escape');
        await expect(count).toHaveText('5');
        await expect(value).toHaveText('2026-1-17,2026-1-17,2026-1-19,空,不正');
    });

    test('ローカル日付・空・不正・部分入力・親更新とカレンダー選択', async ({ page }) => {
        const field = page.getByRole('group', { name: '通常', exact: true });
        const value = page.getByRole('status', { name: '親の値' });
        const count = page.getByRole('status', { name: '通知回数' });
        await enterDate(field, '01/16/2026');
        await expect(value).toHaveText('2026-1-16');
        await enterDate(field, '01/15/2026');
        await expect(value).toHaveText('2026-1-15');
        await enterDate(field, '02/31/2026');
        await expect(value).toHaveText('不正');
        await expect(field).toHaveAttribute('aria-invalid', 'true');
        await enterDate(field, '01/15/2026');
        await expect(value).toHaveText('2026-1-15');
        await expect(field).toHaveAttribute('aria-invalid', 'false');
        await field.getByRole('spinbutton', { name: 'Day', exact: true }).click();
        await page.keyboard.press('Backspace');
        await page.getByRole('button', { name: '親から更新' }).focus();
        await expect(value).toHaveText('空');
        await enterDate(field, '01/15/2026');
        await expect(value).toHaveText('2026-1-15');
        const before = await count.textContent();
        await page.getByRole('button', { name: '親から更新' }).click();
        await expect(count).toHaveText(before!);
        await expect(field.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('16');
        await field.getByRole('button', { name: /Choose date/ }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('gridcell', { name: '15', exact: true }).click();
        await expect(value).toHaveText('2026-1-15');
        await expect(dialog).not.toBeVisible();
        await expect(field.getByRole('button', { name: /Choose date/ })).toBeFocused();
        await field.getByRole('button', { name: 'Clear' }).click();
        await expect(value).toHaveText('空');
    });

    test('状態・最小日・説明とロケールの契約', async ({ page }) => {
        const field = page.getByRole('group', { name: '通常', exact: true });
        await expect(field).toHaveAttribute('aria-describedby', 'date-description controlled-date-helper-text');
        await expect(field).toHaveAttribute('aria-labelledby', 'controlled-date-label');
        await expect(page.locator('#controlled-date-helper-text')).toHaveText('日付を入力してください');
        await expect(page.locator('label[for="controlled-date"]')).toHaveText('通常');
        await expect(page.locator('input#controlled-date')).toHaveAttribute('name', 'controlledDate');
        await expect(page.getByRole('group', { name: '必須' })).toContainText('MM');
        await expect(page.getByRole('group', { name: '必須' }).locator('input')).toHaveJSProperty('required', true);
        await expect(page.getByRole('group', { name: 'エラー', exact: true })).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByRole('group', { name: 'ラベルなし', exact: true })).toBeVisible();
        const count = page.getByRole('status', { name: '通知回数' });
        const before = await count.textContent();
        const disabled = page.getByRole('group', { name: '無効', exact: true });
        await expect(disabled.getByRole('button')).toBeDisabled();
        await expect(disabled.getByRole('spinbutton').first()).toHaveAttribute('aria-disabled', 'true');
        const readOnly = page.getByRole('group', { name: '読み取り専用', exact: true });
        await readOnly.getByRole('spinbutton').first().click();
        await page.keyboard.press('ArrowUp');
        await expect(count).toHaveText(before!);
        await expect(readOnly.getByRole('spinbutton').first()).toHaveText('01');
        const japanese = page.getByRole('group', { name: '日本語', exact: true });
        await expect(japanese.getByRole('spinbutton').first()).toHaveText('2026');
        await expect(japanese).toContainText('/');
        const iso = page.getByRole('group', { name: 'ISO', exact: true });
        await expect(iso.getByRole('spinbutton').first()).toHaveText('2026');
        await expect(iso).toContainText('-');
        const minimum = page.getByRole('group', { name: '最小日', exact: true });
        await minimum.getByRole('button', { name: /Choose date/ }).click();
        await expect(page.getByRole('gridcell', { name: '14', exact: true })).toBeDisabled();
        await expect(page.getByRole('gridcell', { name: '15', exact: true })).toBeEnabled();
        await page.keyboard.press('Escape');
    });

    for (const width of [375, 1280]) {
        test(`配置とTab移動 (${width}px)`, async ({ page }) => {
            await page.setViewportSize({ width, height: 1000 });
            const field = page.getByRole('group', { name: '通常', exact: true });
            const reference = page.getByRole('textbox', { name: '基準欄', exact: true });
            const box = (await field.boundingBox())!;
            const referenceBox = (await reference.locator('..').boundingBox())!;
            expect(Math.abs(box.x - referenceBox.x)).toBeLessThan(1);
            expect(Math.abs(box.width - referenceBox.width)).toBeLessThan(1);
            expect(Math.abs(box.height - referenceBox.height)).toBeLessThan(1);
            expect(await field.evaluate(element => getComputedStyle(element).fontSize)).toBe(await reference.evaluate(element => getComputedStyle(element).fontSize));
            expect((await page.getByRole('group', { name: '小サイズ', exact: true }).boundingBox())!.height).toBeLessThan(box.height);
            for (const element of [field, page.locator('label[for="controlled-date"]'), page.getByText(/長い補助文が/), reference]) {
                const bounds = (await element.boundingBox())!;
                expect(bounds.x).toBeGreaterThanOrEqual(0);
                expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
            }
            if (width === 375) expect((await page.getByText(/長い補助文が/).boundingBox())!.height).toBeGreaterThan(40);
            await field.getByRole('spinbutton').first().focus();
            await page.keyboard.press('Tab');
            await expect(field.getByRole('button', { name: /Choose date/ })).toBeFocused();
            await field.getByRole('button', { name: /Choose date/ }).click();
            const dialog = page.getByRole('dialog');
            const calendar = (await dialog.boundingBox())!;
            expect(calendar.x).toBeGreaterThanOrEqual(0);
            expect(calendar.x + calendar.width).toBeLessThanOrEqual(width);
            await dialog.getByRole('gridcell', { name: '16', exact: true }).click();
            await expect(page.getByRole('status', { name: '親の値' })).toHaveText('2026-1-16');
        });
    }

    test('coarseポインターのmobile選択・確定・フォーカス復帰', async ({ browser, baseURL }) => {
        const context = await browser.newContext({ baseURL, viewport: { width: 375, height: 1000 }, hasTouch: true, isMobile: true });
        const page = await context.newPage();
        await page.goto('/e2e/chdatepicker.html');
        const field = page.getByRole('group', { name: '通常', exact: true });
        const open = field.getByRole('button', { name: /Choose date/ });
        await open.click();
        const dialog = page.getByRole('dialog');
        const calendar = (await dialog.boundingBox())!;
        expect(calendar.x).toBeGreaterThanOrEqual(0);
        expect(calendar.x + calendar.width).toBeLessThanOrEqual(375);
        await dialog.getByRole('gridcell', { name: '16', exact: true }).click();
        await dialog.getByRole('button', { name: 'OK', exact: true }).click();
        await expect(dialog).not.toBeVisible();
        await expect(page.getByRole('status', { name: '親の値' })).toHaveText('2026-1-16');
        await expect(open).toBeFocused();
        const box = (await field.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(375);
        await context.close();
    });
});

test.describe('Scheduler', () => {
    test.setTimeout(180_000);
    test.beforeEach(async ({ page, account }) => {
        void account;
        await page.setViewportSize({ width: 1280, height: 1000 });
        await page.goto('/scheduler');
        // ホストの今日に依存せずFullCalendarを対象月へ移動する。
        while (!(await page.locator('.fc-daygrid-day[data-date="2026-01-15"]').count())) {
            const visibleDate = await page.locator('.fc-daygrid-day').nth(15).getAttribute('data-date');
            const targetIsPast = visibleDate! > '2026-01-15';
            await page.locator(targetIsPast ? '.fc-prev-button' : '.fc-next-button').click();
        }
        const day = (await page.locator('.fc-daygrid-day[data-date="2026-01-15"] .fc-daygrid-day-frame').boundingBox())!;
        const x = day.x + day.width / 2, y = day.y + day.height / 2;
        await page.mouse.move(x, y);
        for (const clickCount of [1, 2]) {
            await page.mouse.down({ clickCount });
            await page.mouse.move(x + clickCount, y);
            await page.mouse.up({ clickCount });
            await page.evaluate(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
        }
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.getByRole('textbox', { name: 'Title', exact: true }).fill('日付入力検証');
    });

    test('連続入力・空と不正の送信抑止・訂正', async ({ page }) => {
        const modal = page.getByRole('dialog');
        const start = modal.getByRole('group', { name: 'Start Date', exact: true });
        const day = start.getByRole('spinbutton', { name: 'Day', exact: true });
        await day.click();
        await day.press('1');
        await expect(day).toBeFocused();
        await expect(day).toHaveText('01');
        await day.press('5');
        await expect(day).toHaveText('15');
        let posts = 0;
        page.on('request', request => { if (request.url().endsWith('/api/scheduler/register') && request.method() === 'POST') posts++; });
        for (const invalid of ['empty', 'invalid']) {
            if (invalid === 'empty') { await day.click(); await day.press('Backspace'); }
            else await enterDate(start, '02/31/2026');
            await modal.getByRole('button', { name: 'Create', exact: true }).click();
            await expect(start).toHaveAttribute('aria-invalid', 'true');
            const helper = modal.getByText('開始日時を入力してください', { exact: true });
            await expect(helper).toBeVisible();
            expect((await start.getAttribute('aria-describedby'))?.split(' ')).toContain(await helper.getAttribute('id'));
            expect(posts).toBe(0);
            await enterDate(start, '01/15/2026');
            await expect(start).toHaveAttribute('aria-invalid', 'false');
            await expect(helper).toHaveCount(0);
        }
    });
    test('終了日：連続入力・空と不正と下限未満の送信抑止・訂正', async ({ page }) => {
        const modal = page.getByRole('dialog');
        const start = modal.getByRole('group', { name: 'Start Date', exact: true });
        const end = modal.getByRole('group', { name: 'End Date', exact: true });
        const day = end.getByRole('spinbutton', { name: 'Day', exact: true });
        await day.click();
        await day.press('1');
        await expect(day).toBeFocused();
        await expect(day).toHaveText('01');
        await day.press('7');
        await expect(day).toHaveText('17');
        let posts = 0;
        page.on('request', request => { if (request.url().endsWith('/api/scheduler/register') && request.method() === 'POST') posts++; });
        for (const invalid of ['empty', 'invalid', 'before']) {
            if (invalid === 'empty') { await day.click(); await day.press('Backspace'); }
            else await enterDate(end, invalid === 'invalid' ? '02/31/2026' : '01/14/2026');
            await modal.getByRole('button', { name: 'Create', exact: true }).click();
            await expect(end).toHaveAttribute('aria-invalid', 'true');
            const helper = modal.getByText(invalid === 'before' ? '終了日は開始日以降を指定してください' : '終了日時を入力してください', { exact: true });
            await expect(helper).toBeVisible();
            expect((await end.getAttribute('aria-describedby'))?.split(' ')).toContain(await helper.getAttribute('id'));
            expect(posts).toBe(0);
            await enterDate(end, '01/17/2026');
            await expect(end).toHaveAttribute('aria-invalid', 'false');
            await expect(helper).toHaveCount(0);
        }
        // 終了日の訂正で、別項目の開始日エラーを消さない。
        await start.getByRole('button', { name: 'Clear' }).click();
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        await enterDate(end, '01/18/2026');
        await expect(start).toHaveAttribute('aria-invalid', 'true');
        await expect(modal.getByText('開始日時を入力してください', { exact: true })).toBeVisible();
        expect(posts).toBe(0);
    });
    for (const width of [375, 1280]) {
        test.describe(`${width}pxの操作`, () => {
            test.use({ hasTouch: width === 375, isMobile: width === 375 });
            test(`配置・日付選択・フォーカス復帰 (${width}px)`, async ({ page }) => {
                await page.setViewportSize({ width, height: 1000 });
                const modal = page.getByRole('dialog');
                const start = modal.getByRole('group', { name: 'Start Date', exact: true });
                const end = modal.getByRole('group', { name: 'End Date', exact: true });
                // モーダル表示と幅変更の遷移完了後に、同じ配置の座標を測る。
                await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
                const a = (await start.boundingBox())!, b = (await end.boundingBox())!;
                expect(Math.abs(a.x - b.x)).toBeLessThan(1);
                expect(Math.abs(a.width - b.width)).toBeLessThan(1);
                expect(Math.abs(a.height - b.height)).toBeLessThan(1);
                expect(await start.evaluate(e => getComputedStyle(e).fontSize)).toBe(await end.evaluate(e => getComputedStyle(e).fontSize));
                const arrow = (await modal.locator('[data-testid="ArrowDownwardIcon"]').boundingBox())!;
                expect(arrow.y).toBeGreaterThanOrEqual(a.y + a.height + 7);
                expect(b.y).toBeGreaterThanOrEqual(arrow.y + arrow.height + 7);
                for (const box of [a, b, arrow, (await modal.getByRole('textbox', { name: 'Title', exact: true }).boundingBox())!]) {
                    expect(box.x).toBeGreaterThanOrEqual(0);
                    expect(box.x + box.width).toBeLessThanOrEqual(width);
                }
                await start.getByRole('spinbutton', { name: 'Day', exact: true }).click();
                await page.keyboard.press('Backspace');
                await modal.getByRole('button', { name: 'Create', exact: true }).click();
                const helper = modal.getByText('開始日時を入力してください', { exact: true });
                const helperBox = (await helper.boundingBox())!;
                expect(helperBox.x + helperBox.width).toBeLessThanOrEqual(width);
                expect(await helper.evaluate(e => e.scrollWidth <= e.clientWidth)).toBeTruthy();
                await enterDate(start, '01/15/2026');
                await start.getByRole('spinbutton').first().focus();
                await page.keyboard.press('Tab');
                const open = start.getByRole('button', { name: /Choose date/ });
                await expect(open).toBeFocused();
                await open.click();
                const calendar = page.getByRole('dialog').last();
                const bounds = (await calendar.boundingBox())!;
                expect(bounds.x).toBeGreaterThanOrEqual(0);
                expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
                await calendar.getByRole('gridcell', { name: '14', exact: true }).click();
                if (width === 375) await calendar.getByRole('button', { name: 'OK', exact: true }).click();
                await expect(open).toBeFocused();
                await expect(start.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('14');
                const endOpen = end.getByRole('button', { name: /Choose date/ });
                await endOpen.click();
                const endCalendar = page.getByRole('dialog').last();
                await expect(endCalendar.getByRole('gridcell', { name: '13', exact: true })).toBeDisabled();
                await endCalendar.getByRole('gridcell', { name: '17', exact: true }).click();
                if (width === 375) await endCalendar.getByRole('button', { name: 'OK', exact: true }).click();
                await expect(endOpen).toBeFocused();
                await expect(end.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('17');
            });
        });
    }

    for (const endDay of ['15', '17']) {
        test(`実API保存と再読込 (1月15日〜${endDay}日)`, async ({ page, environment }) => {
            const modal = page.getByRole('dialog');
            const title = `終日15-${endDay}`;
            await modal.getByRole('textbox', { name: 'Title', exact: true }).fill(title);
            const start = modal.getByRole('group', { name: 'Start Date', exact: true });
            await enterDate(start, '01/15/2026');
            // 終了日をカレンダーで選択し、包括範囲の保存境界を確認する。
            await modal.getByRole('group', { name: 'End Date', exact: true }).getByRole('button', { name: /Choose date/ }).click();
            await page.getByRole('dialog').last().getByRole('gridcell', { name: endDay, exact: true }).click();
            const saved = page.waitForResponse(r => r.url().endsWith('/api/scheduler/register') && r.request().method() === 'POST');
            await modal.getByRole('button', { name: 'Create', exact: true }).click();
            const response = await saved;
            expect(response.ok()).toBeTruthy();
            const exclusiveEnd = `2026-01-${Number(endDay) + 1}`;
            expect(response.request().postDataJSON()).toEqual(expect.objectContaining({ kind: 'ALL_DAY', startDate: '2026-01-15', endDate: exclusiveEnd, startAt: null, endAt: null }));
            await page.reload();
            while (!(await page.locator('.fc-daygrid-day[data-date="2026-01-15"]').count())) {
                const date = await page.locator('.fc-daygrid-day').nth(15).getAttribute('data-date');
                await page.locator(date! > '2026-01-15' ? '.fc-prev-button' : '.fc-next-button').click();
            }
            const event = page.locator('.fc-event').filter({ hasText: title }).first();
            await expect(event).toBeVisible();
            const loaded = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/getEvents/2026-01-01/2026-01-31');
            expect(loaded.ok).toBeTruthy();
            expect(loaded.body).toEqual(expect.arrayContaining([expect.objectContaining({ title, kind: 'ALL_DAY', startDate: '2026-01-15', endDate: exclusiveEnd })]));
            await event.click();
            await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
            const formatted = await page.evaluate(d => new Date(d).toLocaleDateString(), '2026-01-15T00:00:00');
            await expect(page.getByText(formatted, { exact: true }).first()).toBeVisible();
            const endFormatted = await page.evaluate(d => new Date(d).toLocaleDateString(), `2026-01-${endDay}T00:00:00`);
            await expect(page.getByText(endFormatted, { exact: true }).last()).toBeVisible();
        });
    }

    test('通常から終日への往復で暦日と翌日境界を維持する', async ({ page }) => {
        const modal = page.getByRole('dialog');
        const check = modal.getByRole('checkbox');
        await check.uncheck();
        for (const [label, hour] of [['Start Date & Time', '9'], ['End Date & Time', '5']]) {
            const field = modal.getByRole('group', { name: label, exact: true });
            if (label.startsWith('End')) {
                const day = field.getByRole('spinbutton', { name: 'Day', exact: true });
                await day.click(); await day.press('ArrowDown');
            }
            const hours = field.getByRole('spinbutton', { name: 'Hours', exact: true });
            await hours.click(); await hours.press(hour);
            const period = field.getByRole('spinbutton', { name: 'Meridiem', exact: true });
            await period.click(); await period.press(label.startsWith('Start') ? 'a' : 'p');
            await expect(field.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('15');
            await expect(hours).toHaveText(label.startsWith('Start') ? '09' : '05');
            await expect(field.getByRole('spinbutton', { name: 'Minutes', exact: true })).toHaveText('00');
            await expect(period).toHaveText(label.startsWith('Start') ? 'AM' : 'PM');
        }
        await check.check();
        for (const label of ['Start Date', 'End Date']) await expect(modal.getByRole('group', { name: label, exact: true }).getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('15');
        await check.uncheck();
        for (const [label, day] of [['Start Date & Time', '15'], ['End Date & Time', '16']]) {
            const field = modal.getByRole('group', { name: label, exact: true });
            await expect(field.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText(day);
            await expect(field.getByRole('spinbutton', { name: 'Hours', exact: true })).toHaveText('12');
            await expect(field.getByRole('spinbutton', { name: 'Minutes', exact: true })).toHaveText('00');
            await expect(field.getByRole('spinbutton', { name: 'Meridiem', exact: true })).toHaveText('AM');
        }
    });

});
