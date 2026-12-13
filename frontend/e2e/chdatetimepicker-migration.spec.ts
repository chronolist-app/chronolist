import { selectDropdownOption } from './dropdown';
import type { Locator, Page } from '@playwright/test';
import { test, expect, requestFromBrowser } from './fixtures';

const DROPDOWN_LABELS: Record<string, string> = { NONE: 'なし', DATED: '日付', DATETIME: '日付＋時間', HIGH: '高', MIDDLE: '中', LOW: '低' };

/** 年を跨ぐ通常予定を実APIで作り、SidePanelを開く。 */
async function openSidePanel(page: Page, apiBaseURL: string) {
    await page.clock.setFixedTime(new Date('2026-12-02T09:00:00+09:00'));
    expect((await requestFromBrowser(page, apiBaseURL, '/scheduler/register', {
        title: 'SidePanel日時の独立編集', kind: 'DATED', color: 'BLUE', memo: null,
        startAt: '2026-12-31T23:00:00', endAt: '2027-01-01T01:00:00', startDate: null, endDate: null,
    })).ok).toBeTruthy();
    await page.goto('/scheduler');
    await page.locator('.fc-event').filter({ hasText: 'SidePanel日時の独立編集' }).first().click();
    await expect(page.getByRole('heading', { name: 'SidePanel日時の独立編集', exact: true })).toBeVisible();
}

test.describe('SidePanel日時', () => {
    test.use({ timezoneId: 'Asia/Tokyo' });
    test('1280pxで日付・時刻の独立編集と有効な確定だけを一度保存する', async ({ page, account, environment }) => {
        void account;
        await page.setViewportSize({ width: 1280, height: 1000 });
        await openSidePanel(page, environment.apiBaseURL);
        const updates: Record<string, unknown>[] = [];
        page.on('request', request => {
            if (request.url().endsWith('/api/scheduler/update') && request.method() === 'PUT') updates.push(request.postDataJSON());
        });
        const date = page.getByRole('group', { name: '日付', exact: true });
        const time = page.getByRole('group', { name: '時刻', exact: true });
        /** Enter後に欄外へ移動し、PUT応答と編集終了の双方を待つ。 */
        const complete = async (field: Locator) => {
            const saved = page.waitForResponse(response => response.url().endsWith('/api/scheduler/update') && response.request().method() === 'PUT');
            await field.getByRole('spinbutton').first().press('Enter');
            expect((await saved).ok()).toBeTruthy();
            await page.getByRole('checkbox', { name: '終日', exact: true }).focus();
            await expect(field).toHaveCount(0);
        };
        await page.getByText('2026/12/31', { exact: true }).dblclick();
        await expect(date.getByRole('spinbutton').first()).toBeFocused();
        await setSection(date, 'Day', '30');
        expect(updates).toHaveLength(0);
        await complete(date);
        expect(updates).toHaveLength(1);
        expect(updates[0]).toEqual(expect.objectContaining({ startAt: '2026-12-30T23:00:00', endAt: '2027-01-01T01:00:00' }));
        await page.getByText('01:00', { exact: true }).dblclick();
        await expect(time.getByRole('spinbutton').first()).toBeFocused();
        await setSection(time, 'Hours', '02');
        expect(updates).toHaveLength(1);
        await complete(time);
        expect(updates).toHaveLength(2);
        expect(updates[1]).toEqual(expect.objectContaining({ startAt: '2026-12-30T23:00:00', endAt: '2027-01-01T02:00:00' }));
        // 開始時刻の空欄と、終了日の解析不能値は元の表示へ戻す。
        await page.getByText('23:00', { exact: true }).dblclick();
        await time.getByRole('spinbutton', { name: '時間', exact: true }).press('Delete');
        await time.getByRole('spinbutton', { name: '分', exact: true }).press('Enter');
        await expect(page.getByText('23:00', { exact: true })).toBeVisible();
        await page.getByText('2027/01/01', { exact: true }).dblclick();
        await setSection(date, 'Month', '02');
        await setSection(date, 'Day', '30');
        await date.getByRole('spinbutton', { name: '年', exact: true }).press('Enter');
        await expect(page.getByText('2027/01/01', { exact: true })).toBeVisible();
        expect(updates).toHaveLength(2);
        await page.reload();
        await page.locator('.fc-event').filter({ hasText: 'SidePanel日時の独立編集' }).first().click();
        await expect(page.getByText('2026/12/30', { exact: true })).toBeVisible();
        await expect(page.getByText('02:00', { exact: true })).toBeVisible();
        const stored = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/getEvents/2026-12-01/2027-01-03');
        expect(stored.ok).toBeTruthy();
        expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({
            title: 'SidePanel日時の独立編集', kind: 'DATED', startAt: '2026-12-30T23:00:00', endAt: '2027-01-01T02:00:00', startDate: null, endDate: null,
        })]));
    });

    for (const mode of ['time', 'date'] as const) {
        test(`予定切替で${mode === 'time' ? '時刻' : '同一日時・別IDの日付'}draftを別予定へ保存しない`, async ({ page, account, environment }) => {
            void account;
            await page.setViewportSize({ width: 1280, height: 1000 });
            await page.clock.setFixedTime(new Date('2026-12-02T09:00:00+09:00'));
            const a = { title: '切替元A', kind: 'DATED', color: 'BLUE', memo: null,
                startAt: '2026-12-20T10:00:00', endAt: '2026-12-20T11:00:00', startDate: null, endDate: null };
            const b = { ...a, title: '切替先B', ...(mode === 'time' ? {
                startAt: '2026-12-25T14:00:00', endAt: '2026-12-25T15:00:00',
            } : {}) };
            for (const event of [a, b]) {
                expect((await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/register', event)).ok).toBeTruthy();
            }
            const initial = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/getEvents/2026-12-01/2027-01-03');
            expect(initial.ok).toBeTruthy();
            const events = initial.body as { id: number; title: string }[];
            const aId = events.find(event => event.title === a.title)!.id;
            const bId = events.find(event => event.title === b.title)!.id;
            expect(aId).not.toBe(bId);
            await page.goto('/scheduler');
            await page.locator('.fc-event').filter({ hasText: a.title }).first().click();
            await expect(page.getByRole('heading', { name: a.title, exact: true })).toBeVisible();
            const updates: Record<string, unknown>[] = [];
            page.on('request', request => {
                if (request.url().endsWith('/api/scheduler/update') && request.method() === 'PUT') updates.push(request.postDataJSON());
            });
            await page.getByText(mode === 'time' ? '10:00' : '2026/12/20', { exact: true }).first().dblclick();
            const editor = page.getByRole('group', { name: mode === 'time' ? '時刻' : '日付', exact: true });
            await setSection(editor, mode === 'time' ? 'Minutes' : 'Day', mode === 'time' ? '35' : '21');
            expect(updates).toHaveLength(0);
            await page.locator('.fc-event').filter({ hasText: b.title }).first().click();
            await expect(page.getByRole('heading', { name: b.title, exact: true })).toBeVisible();
            // クリックのblurでAが確定する場合も、保存先はAだけでなければならない。
            expect(updates.length).toBeLessThanOrEqual(1);
            for (const update of updates) expect(update.id).toBe(aId);
            const confirmedBeforeSwitch = updates.length;
            // 旧実装で残ったeditorにもEnterを送り、誤保存そのものを検出する。
            const staleEditor = await editor.count();
            if (staleEditor) await editor.getByRole('spinbutton').first().press('Enter');
            else await page.keyboard.press('Enter');
            await page.getByRole('checkbox', { name: '終日', exact: true }).focus();
            const stored = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/getEvents/2026-12-01/2027-01-03');
            expect(stored.ok).toBeTruthy();
            expect.soft(staleEditor).toBe(0);
            await expect(page.getByText(mode === 'time' ? '14:00' : '2026/12/20', { exact: true }).first()).toBeVisible();
            expect(updates).toHaveLength(confirmedBeforeSwitch);
            expect(updates.filter(update => update.id === bId)).toHaveLength(0);
            expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ ...b, id: bId })]));
        });
    }

    test('375pxで終日ラベル・矢印・終了欄と編集開始の配置を維持する', async ({ page, account, environment }) => {
        void account;
        await page.setViewportSize({ width: 375, height: 1000 });
        await openSidePanel(page, environment.apiBaseURL);
        const startText = page.getByText('2026/12/31', { exact: true });
        const endText = page.getByText('2027/01/01', { exact: true });
        const startRow = startText.locator('..');
        const endRow = endText.locator('..');
        const startBox = (await startRow.boundingBox())!;
        const endBox = (await endRow.boundingBox())!;
        const arrow = (await page.getByTestId('ArrowDownwardIcon').boundingBox())!;
        const label = (await page.getByText('終日', { exact: true }).boundingBox())!;
        expect(label.y + label.height).toBeLessThanOrEqual(startBox.y);
        expect(startBox.y + startBox.height + 7).toBeLessThanOrEqual(arrow.y);
        expect(arrow.y + arrow.height + 7).toBeLessThanOrEqual(endBox.y);
        expect(Math.abs(startBox.x - endBox.x)).toBeLessThan(2);
        expect(Math.abs(startBox.width - endBox.width)).toBeLessThan(2);
        for (const box of [startBox, endBox, arrow, label]) {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(375);
        }
        await startText.dblclick();
        const picker = page.getByRole('group', { name: '日付', exact: true });
        await expect(picker.getByRole('spinbutton').first()).toBeFocused();
        await expect(picker.getByRole('spinbutton').first()).toHaveCSS('font-size', '16px');
        const input = (await picker.boundingBox())!;
        const timeText = (await page.getByText('23:00', { exact: true }).boundingBox())!;
        const editedArrow = (await page.getByTestId('ArrowDownwardIcon').boundingBox())!;
        for (const box of [input, timeText]) {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(375);
            expect(box.y + box.height + 7).toBeLessThanOrEqual(editedArrow.y);
        }
        expect(input.x + input.width + 7).toBeLessThanOrEqual(timeText.x);
    });
});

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


test.describe('ToDo日時', () => {
    test.use({ timezoneId: 'Asia/Tokyo' });
    test('1280pxで独立編集・タスク切替・種別切替・登録の保存境界を守る', async ({ page, account, environment }) => {
        void account;
        await page.setViewportSize({ width: 1280, height: 1000 });
        for (const [title, dueDate, dueTime] of [['日時A', '2026-12-31', '23:59'], ['日時B', '2027-01-01', '00:00']]) {
            expect((await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', {
                title, dueKind: 'DATETIME', dueDate, dueTime, priority: 'HIGH', isCompleted: false, memo: null,
            })).ok).toBeTruthy();
        }
        const updates: Record<string, unknown>[] = [];
        page.on('request', request => {
            if (request.url().endsWith('/api/todolist/update') && request.method() === 'PUT') updates.push(request.postDataJSON());
        });
        await page.goto('/todolist');
        const row = (title: string) => page.locator('.todolabel-title').filter({ hasText: title });
        const due = page.locator('.task-detail-display-due');
        const picker = due.getByRole('group', { name: '期日の日時', exact: true });
        const complete = async () => {
            const saved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
            await picker.getByRole('spinbutton', { name: '年', exact: true }).press('Enter');
            expect((await saved).ok()).toBeTruthy();
            await due.getByRole('combobox').focus();
        };
        await row('日時A').click();
        await setSection(picker, 'Day', '30');
        expect(updates).toHaveLength(0);
        await complete();
        expect(updates).toHaveLength(1);
        expect(updates.at(-1)).toEqual(expect.objectContaining({ title: '日時A', dueDate: '2026-12-30', dueTime: '23:59' }));
        const idA = updates[0].id;
        await setSection(picker, 'Minutes', '58');
        await complete();
        expect(updates).toHaveLength(2);
        expect(updates.at(-1)).toEqual(expect.objectContaining({ id: idA, dueDate: '2026-12-30', dueTime: '23:58' }));
        await setSection(picker, 'Day', '29');
        const switched = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
        await row('日時B').click();
        expect((await switched).ok()).toBeTruthy();
        await expect(picker.getByRole('spinbutton', { name: '時間', exact: true })).toHaveText('00');
        expect(updates).toHaveLength(3);
        expect(updates.at(-1)).toEqual(expect.objectContaining({ id: idA, dueDate: '2026-12-29', dueTime: '23:58' }));
        await picker.getByRole('spinbutton', { name: '年', exact: true }).press('Delete');
        await picker.getByRole('spinbutton', { name: '月', exact: true }).press('Enter');
        await row('日時A').click();
        expect(updates).toHaveLength(3);
        await setSection(picker, 'Month', '02');
        await setSection(picker, 'Day', '30');
        await picker.getByRole('spinbutton', { name: '年', exact: true }).press('Enter');
        await row('日時B').click();
        expect(updates).toHaveLength(3);
        for (const kind of ['DATED', 'NONE']) {
            if (kind === 'NONE') {
                const reset = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
                await selectDropdownOption(due.getByRole('combobox'), '日付＋時間');
                expect((await reset).ok()).toBeTruthy();
            }
            await setSection(picker, 'Minutes', '45');
            const saved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
            await selectDropdownOption(due.getByRole('combobox'), DROPDOWN_LABELS[kind] ?? kind);
            expect((await saved).ok()).toBeTruthy();
            expect(updates.at(-1)).toEqual(expect.objectContaining({ dueKind: kind, dueTime: null }));
        }
        expect(updates).toHaveLength(6);
        await page.getByRole('button', { name: '新規作成', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('タスク名', { exact: true }).fill('日時登録');
        await selectDropdownOption(dialog.getByRole('combobox', { name: '期日', exact: false }), '日付＋時間');
        const registerPicker = dialog.getByRole('group', { name: '期日の日時', exact: true });
        await setDateTime(registerPicker, ['2028', '02', '29', '12', '00', 'a']);
        const registered = page.waitForResponse(response => response.url().endsWith('/api/todolist/register') && response.request().method() === 'POST');
        await dialog.getByRole('button', { name: '登録', exact: true }).click();
        const response = await registered;
        expect(response.ok()).toBeTruthy();
        expect(response.request().postDataJSON()).toEqual(expect.objectContaining({ dueKind: 'DATETIME', dueDate: '2028-02-29', dueTime: '00:00' }));
        await page.reload();
        const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
        expect(stored.body).toEqual(expect.arrayContaining([
            expect.objectContaining({ title: '日時A', dueDate: '2026-12-29', dueTime: '23:58:00' }),
            expect.objectContaining({ title: '日時B', dueKind: 'NONE', dueDate: null, dueTime: null }),
            expect.objectContaining({ title: '日時登録', dueDate: '2028-02-29', dueTime: '00:00:00' }),
        ]));
    });

    test('登録の初期時刻とDATEDを経由した時刻draftを保持する', async ({ page, account }) => {
        void account;
        await page.goto('/todolist');
        await page.getByRole('button', { name: '新規作成', exact: true }).click();
        const dialog = page.getByRole('dialog');
        const kind = dialog.getByRole('combobox', { name: '期日', exact: false });
        await dialog.getByLabel('タスク名', { exact: true }).fill('初期日時登録');
        await selectDropdownOption(kind, '日付＋時間');
        const picker = dialog.getByRole('group', { name: '期日の日時', exact: true });
        await expect(picker.getByRole('spinbutton', { name: '時間', exact: true })).toHaveText('00');
        await expect(picker.getByRole('spinbutton', { name: '分', exact: true })).toHaveText('00');
        const initial = page.waitForResponse(response => response.url().endsWith('/api/todolist/register') && response.request().method() === 'POST');
        await dialog.getByRole('button', { name: '登録', exact: true }).click();
        expect((await initial).request().postDataJSON()).toEqual(expect.objectContaining({ dueTime: '00:00' }));
        await page.getByRole('button', { name: '新規作成', exact: true }).click();
        await dialog.getByLabel('タスク名', { exact: true }).fill('時刻保持登録');
        await selectDropdownOption(kind, '日付＋時間');
        await setDateTime(picker, ['2026', '12', '31', '11', '45', 'p']);
        await selectDropdownOption(kind, '日付');
        const date = dialog.getByRole('group', { name: '期日の日付', exact: true });
        await setSection(date, 'Day', '30');
        await selectDropdownOption(kind, '日付＋時間');
        await expect(picker.getByRole('spinbutton', { name: '時間', exact: true })).toHaveText('23');
        await expect(picker.getByRole('spinbutton', { name: '分', exact: true })).toHaveText('45');
        const saved = page.waitForResponse(response => response.url().endsWith('/api/todolist/register') && response.request().method() === 'POST');
        await dialog.getByRole('button', { name: '登録', exact: true }).click();
        expect((await saved).request().postDataJSON()).toEqual(expect.objectContaining({ dueDate: '2026-12-30', dueTime: '23:45' }));
    });

    test('375pxで期日・日時・優先度が収まり代表入力を継続できる', async ({ page, account }) => {
        void account;
        await page.setViewportSize({ width: 375, height: 1000 });
        await page.goto('/todolist');
        await page.getByRole('button', { name: '新規作成', exact: true }).click();
        const dialog = page.getByRole('dialog');
        const kind = dialog.getByRole('combobox', { name: '期日', exact: false });
        await selectDropdownOption(kind, '日付＋時間');
        const picker = dialog.getByRole('group', { name: '期日の日時', exact: true });
        const priority = dialog.getByRole('combobox', { name: '優先度', exact: false });
        await expect(dialog.locator('.modal-dialog')).toHaveCSS('transform', 'none');
        const boxes = await Promise.all([kind, picker, priority].map(async field => (await field.boundingBox())!));
        for (const box of boxes) {
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(375);
            expect(Math.abs(box.x - boxes[0].x)).toBeLessThan(2);
        }
        expect(boxes[1].y).toBeGreaterThanOrEqual(boxes[0].y + boxes[0].height);
        expect(boxes[2].y).toBeGreaterThan(boxes[1].y + boxes[1].height);
        for (const label of ['期日', '優先度']) {
            const box = (await dialog.locator('label').filter({ hasText: label }).boundingBox())!;
            const fieldBox = boxes[label === '期日' ? 0 : 2];
            expect(fieldBox.y - (box.y + box.height)).toBeGreaterThanOrEqual(0);
            expect(fieldBox.y - (box.y + box.height)).toBeLessThan(24);
        }
        await setSection(picker, 'Minutes', '35');
        await expect(picker.getByRole('spinbutton', { name: '分', exact: true })).toHaveText('35');
        expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
    });
});
