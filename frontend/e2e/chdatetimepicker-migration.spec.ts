import type { Locator, Page } from '@playwright/test';
import { test, expect, requestFromBrowser } from './fixtures';

/** 日時セクションをキーボードから入力する。 */
async function setSection(field: Locator, name: string, value: string) {
    const translated = { Year: '年', Month: '月', Day: '日', Hours: '時間', Minutes: '分' }[name];
    const section = field.getByRole('spinbutton', { name: translated && await field.getByRole('spinbutton', { name: translated, exact: true }).count() ? translated : name, exact: true });
    await section.focus();
    await section.press('Delete');
    await section.pressSequentially(value);
}

/** 日時の各セクションを、一つずつ指定して入力する。 */
async function setDateTime(field: Locator, values: string[]) {
    const japanese = await field.getByRole('spinbutton', { name: '年', exact: true }).count();
    const adjusted = japanese ? [values[0], values[1], values[2], String(Number(values[3]) % 12 + (values[5] === 'p' ? 12 : 0)).padStart(2, '0'), values[4]] : values;
    for (const [index, name] of (japanese ? ['年', '月', '日', '時間', '分'] : ['Year', 'Month', 'Day', 'Hours', 'Minutes', 'Meridiem']).entries()) {
        await setSection(field, name, adjusted[index]);
    }
}

/** 表示月を固定し、FullCalendarの日付操作から作成モーダルを開く。 */
async function openModal(page: Page) {
    await page.clock.setFixedTime(new Date('2026-12-02T09:00:00+09:00'));
    await page.goto('/scheduler');
    const frame = page.locator('.fc-daygrid-day[data-date="2026-12-31"] .fc-daygrid-day-frame');
    await expect(frame).toBeVisible();
    const box = (await frame.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    for (const clickCount of [1, 2]) {
        await page.mouse.down({ clickCount });
        await page.mouse.move(x + clickCount, y);
        await page.mouse.up({ clickCount });
        await page.evaluate(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
    }
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await modal.getByRole('checkbox').uncheck();
    return modal;
}

test.describe('Scheduler作成日時', () => {
    test.use({ timezoneId: 'Asia/Tokyo' });
    test('1280pxで入力・エラー・終日切替・日跨ぎ保存を維持する', async ({ page, account, environment }) => {
        void account;
        await page.setViewportSize({ width: 1280, height: 1000 });
        const modal = await openModal(page);
        await modal.getByRole('textbox', { name: 'Title', exact: true }).fill('日時共通部品の保存確認');
        const start = modal.getByRole('group', { name: 'Start Date & Time', exact: true });
        const end = modal.getByRole('group', { name: 'End Date & Time', exact: true });
        let posts = 0;
        page.on('request', request => { if (request.url().endsWith('/api/scheduler/register') && request.method() === 'POST') posts++; });
        await start.getByRole('spinbutton', { name: '年', exact: true }).press('Delete');
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        await expect(modal.getByText('開始日時を入力してください', { exact: true })).toBeVisible();
        await expect(start).toHaveAttribute('aria-invalid', 'true');
        const description = await start.getAttribute('aria-describedby');
        await expect(page.locator(`[id="${description}"]`)).toHaveText('開始日時を入力してください');
        expect(posts).toBe(0);
        await setSection(start, 'Year', '0001');
        await expect(modal.getByText('開始日時を入力してください', { exact: true })).toHaveCount(0);
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        await expect(start).toHaveAttribute('aria-invalid', 'true');
        expect(posts).toBe(0);
        await setSection(start, 'Year', '2026');
        await expect(start).not.toHaveAttribute('aria-invalid', 'true');
        await end.getByRole('spinbutton', { name: '年', exact: true }).press('Delete');
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        await expect(modal.getByText('終了日時を入力してください', { exact: true })).toBeVisible();
        await expect(end).toHaveAttribute('aria-invalid', 'true');
        const endDescription = await end.getAttribute('aria-describedby');
        await expect(page.locator(`[id="${endDescription}"]`)).toHaveText('終了日時を入力してください');
        expect(posts).toBe(0);
        await setSection(end, 'Year', '0001');
        await expect(modal.getByText('終了日時を入力してください', { exact: true })).toHaveCount(0);
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        await expect(end).toHaveAttribute('aria-invalid', 'true');
        expect(posts).toBe(0);
        await setSection(end, 'Year', '2026');
        await expect(end).not.toHaveAttribute('aria-invalid', 'true');
        const month = start.getByRole('spinbutton', { name: '月', exact: true });
        await month.focus();
        await month.press('Delete');
        await month.pressSequentially('1');
        await expect(month).toBeFocused();
        await expect(month).toHaveText('01');
        await month.pressSequentially('2');
        await expect(start.getByRole('spinbutton', { name: '日', exact: true })).toBeFocused();
        await expect(month).toHaveText('12');
        await setDateTime(start, ['2026', '12', '31', '11', '30', 'p']);
        await setDateTime(end, ['2027', '01', '01', '12', '30', 'a']);
        await modal.getByRole('checkbox').check();
        const date = modal.getByRole('group', { name: 'Start Date', exact: true });
        await expect(date.getByRole('spinbutton', { name: '日', exact: true })).toHaveText('31');
        await expect(modal.getByRole('group', { name: 'End Date', exact: true }).getByRole('spinbutton', { name: '日', exact: true })).toHaveText('01');
        await modal.getByRole('checkbox').uncheck();
        await expect(start.getByRole('spinbutton', { name: '時間', exact: true })).toHaveText('00');
        await expect(start.getByRole('spinbutton', { name: 'Meridiem', exact: true })).toHaveCount(0);
        await expect(end.getByRole('spinbutton', { name: '日', exact: true })).toHaveText('02');
        await setDateTime(start, ['2026', '12', '31', '11', '30', 'p']);
        await setDateTime(end, ['2027', '01', '01', '12', '30', 'a']);
        const saved = page.waitForResponse(response => response.url().endsWith('/api/scheduler/register') && response.request().method() === 'POST');
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        const response = await saved;
        expect(response.ok()).toBeTruthy();
        const expected = { kind: 'DATED', startAt: '2026-12-31T23:30:00', endAt: '2027-01-01T00:30:00', startDate: null, endDate: null };
        expect(response.request().postDataJSON()).toEqual(expect.objectContaining(expected));
        expect(posts).toBe(1);
        await page.reload();
        await expect(page.locator('.fc-event').filter({ hasText: '日時共通部品の保存確認' }).first()).toBeVisible();
        const stored = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/getEvents/2026-12-01/2027-01-03');
        expect(stored.ok).toBeTruthy();
        expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ ...expected, title: '日時共通部品の保存確認' })]));
    });
});

test.describe('Schedulerの狭幅配置', () => {
    test.use({ timezoneId: 'Asia/Tokyo', viewport: { width: 375, height: 1000 }, hasTouch: true });
    test('375pxで配置・入力継続・モバイル選択を確認する', async ({ page, account }) => {
        void account;
        const modal = await openModal(page);
        const start = modal.getByRole('group', { name: 'Start Date & Time', exact: true });
        const end = modal.getByRole('group', { name: 'End Date & Time', exact: true });
        expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBeFalsy();
        const startBox = (await start.boundingBox())!;
        const endBox = (await end.boundingBox())!;
        expect(startBox.x).toBeGreaterThanOrEqual(0);
        expect(startBox.x + startBox.width).toBeLessThanOrEqual(375);
        expect(endBox.x).toBeGreaterThanOrEqual(0);
        expect(endBox.x + endBox.width).toBeLessThanOrEqual(375);
        expect(Math.abs(startBox.x - endBox.x)).toBeLessThan(2);
        expect(Math.abs(startBox.width - endBox.width)).toBeLessThan(2);
        expect(endBox.y).toBeGreaterThan(startBox.y + startBox.height);
        await expect(start.getByRole('spinbutton').first()).toHaveCSS('font-size', '16px');
        await modal.getByRole('textbox', { name: 'Title', exact: true }).fill('狭幅の補助文確認');
        await start.getByRole('spinbutton', { name: '年', exact: true }).press('Delete');
        await modal.getByRole('button', { name: 'Create', exact: true }).click();
        const helper = modal.getByText('開始日時を入力してください', { exact: true });
        await expect(helper).toBeVisible();
        const helperBox = (await helper.boundingBox())!;
        const startWithErrorBox = (await start.boundingBox())!;
        const endWithErrorBox = (await end.boundingBox())!;
        expect(helperBox.x).toBeGreaterThanOrEqual(0);
        expect(helperBox.x + helperBox.width).toBeLessThanOrEqual(375);
        expect(helperBox.y).toBeGreaterThanOrEqual(startWithErrorBox.y + startWithErrorBox.height);
        expect(helperBox.y + helperBox.height).toBeLessThanOrEqual(endWithErrorBox.y);
        expect(await helper.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
        await setSection(start, 'Year', '2026');
        await setSection(start, 'Minutes', '35');
        await expect(start.getByRole('spinbutton', { name: '分', exact: true })).toHaveText('35');
        await setSection(end, 'Minutes', '45');
        await expect(end.getByRole('spinbutton', { name: '分', exact: true })).toHaveText('45');
        await expect(start.getByRole('button', { name: /日付を選択してください/ })).toBeVisible();
        await start.getByRole('button', { name: /日付を選択してください/ }).click();
        const picker = page.getByRole('dialog').last();
        const box = (await picker.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(375);
        await picker.getByRole('gridcell', { name: '30', exact: true }).click();
        await picker.getByRole('button', { name: '来', exact: true }).click();
        await picker.getByRole('option', { name: '10 時間', exact: true }).click();
        await picker.getByRole('option', { name: '35 分', exact: true }).click();
        await picker.getByRole('button', { name: '確定', exact: true }).click();
        await expect(start.getByRole('spinbutton', { name: '日', exact: true })).toHaveText('30');
        await expect(start.getByRole('spinbutton', { name: '時間', exact: true })).toHaveText('10');
    });
});
