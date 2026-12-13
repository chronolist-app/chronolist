import { selectDropdownOption } from './dropdown';
import type { Locator } from '@playwright/test';
import { test, expect, requestFromBrowser } from './fixtures';

const DROPDOWN_LABELS: Record<string, string> = { NONE: 'なし', DATED: '日付', DATETIME: '日付＋時間', HIGH: '高', MIDDLE: '中', LOW: '低' };

/** 外部ラベルの接続とフォーカス、欄の領域内への収まりを確認する。 */
async function verifyDropdown(label: Locator, select: Locator) {
    await expect(label).toBeVisible();
    const labelId = await label.getAttribute('id');
    expect((await select.getAttribute('aria-labelledby'))?.split(' ')).toContain(labelId);
    await label.click();
    await expect(select).toBeFocused();
    expect(await select.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        const parent = element.parentElement!.parentElement!.getBoundingClientRect();
        return bounds.left >= parent.left - 1 && bounds.right <= parent.right + 1 && bounds.right <= innerWidth;
    })).toBeTruthy();
}

test('Schedulerカラーの旧値取得・メモ更新・再取得を維持する (1280px)', async ({ page, account, environment }) => {
    void account;
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 1000 });
    const month = await page.evaluate(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; });
    const registered = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/register', {
        title: '旧色の予定', kind: 'ALL_DAY', startDate: `${month}-15`, endDate: `${month}-16`,
        startAt: null, endAt: null, color: 'blue', memo: null,
    });
    expect(registered.ok).toBeTruthy();
    const updates: Record<string, unknown>[] = [];
    page.on('request', request => {
        if (request.url() === `${environment.apiBaseURL}/api/scheduler/update` && request.method() === 'PUT') updates.push(request.postDataJSON());
    });
    await page.goto('/scheduler');
    const event = page.locator('.fc-event').filter({ hasText: '旧色の予定' }).first();
    await event.click();
    const color = page.getByRole('combobox', { name: 'カラー', exact: false });
    await expect(color).toHaveText('BLUE');
    await expect(color.locator('[aria-hidden="true"]')).toHaveCSS('background-color', 'rgb(0, 0, 255)');
    await color.click();
    await expect(page.getByRole('option')).toHaveText(['GRAY', 'RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'INDIGO', 'VIOLET', 'PURPLE', 'PINK']);
    const blue = page.getByRole('option', { name: 'BLUE', exact: true });
    await expect(blue.locator('[aria-hidden="true"]')).toHaveCSS('background-color', 'rgb(0, 0, 255)');
    await page.keyboard.press('Escape');
    await expect(color).toHaveText('BLUE');
    await expect(color.locator('[aria-hidden="true"]')).toHaveCSS('background-color', 'rgb(0, 0, 255)');
    expect(updates).toHaveLength(0);
    let stored = await requestFromBrowser(page, environment.apiBaseURL, `/scheduler/getEvents/${month}-01/${month}-28`);
    expect(stored.ok).toBeTruthy();
    expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: registered.body, color: 'blue' })]));
    const saved = page.waitForResponse(response => response.url().endsWith('/api/scheduler/update') && response.request().method() === 'PUT');
    await page.getByRole('textbox', { name: 'メモ', exact: true }).fill('移行確認');
    expect((await saved).ok()).toBeTruthy();
    expect(updates.at(-1)).toEqual(expect.objectContaining({ id: registered.body, color: 'BLUE', memo: '移行確認' }));
    stored = await requestFromBrowser(page, environment.apiBaseURL, `/scheduler/getEvents/${month}-01/${month}-28`);
    expect(stored.ok).toBeTruthy();
    expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: registered.body, color: 'BLUE', memo: '移行確認' })]));
    await page.reload();
    await event.click();
    await expect(color).toHaveText('BLUE');
    await expect(event.locator('.fc-event-main')).toHaveCSS('color', 'rgb(0, 0, 255)');
});
for (const width of [375, 1280]) {
    test(`ToDo期日種別の同期・更新を維持する (${width}px)`, async ({ page, account, environment }) => {
        test.setTimeout(180_000);
        void account;
        await page.setViewportSize({ width, height: 1000 });
        for (const [title, dueKind] of [['期日確認A', 'NONE'], ['期日確認B', 'DATETIME']]) {
            expect((await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', {
                title, dueKind, dueDate: dueKind === 'NONE' ? null : '2026-12-15',
                dueTime: dueKind === 'NONE' ? null : '12:30:00', priority: 'HIGH', isCompleted: false, memo: null,
            })).ok).toBeTruthy();
        }
        const updates: Record<string, unknown>[] = [];
        page.on('request', request => {
            if (request.url() === `${environment.apiBaseURL}/api/todolist/update` && request.method() === 'PUT') updates.push(request.postDataJSON());
        });
        await page.goto('/todolist');
        const due = page.locator('.task-detail-display-due');
        const select = due.getByRole('combobox');
        const row = (title: string) => page.locator('.todolabel').filter({ hasText: title }).locator('.todolabel-title');
        await expect(select).toHaveText('なし');
        await verifyDropdown(due.locator('label'), select);
        await selectDropdownOption(select, '日付');
        await expect(select).toHaveText('なし');
        for (const [title, kind] of [['期日確認A', 'NONE'], ['期日確認B', 'DATETIME'], ['期日確認A', 'NONE']]) {
            await row(title).click();
            await expect(select).toHaveText(DROPDOWN_LABELS[kind] ?? kind);
        }
        expect(updates).toHaveLength(0);
        await select.click();
        await expect(page.getByRole('option')).toHaveText(['なし', '日付', '日付＋時間']);
        await page.keyboard.press('Escape');
        for (const kind of ['DATED', 'DATETIME', 'NONE']) {
            const saved = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/todolist/update` && response.request().method() === 'PUT');
            await selectDropdownOption(select, DROPDOWN_LABELS[kind]);
            expect((await saved).ok()).toBeTruthy();
            await expect(select).toHaveText(DROPDOWN_LABELS[kind] ?? kind);
            const sent = updates.at(-1)!;
            expect(sent.dueKind).toBe(kind);
            if (kind === 'NONE') expect(sent.dueDate).toBeNull();
            else expect(sent.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            if (kind === 'DATETIME') expect(sent.dueTime).toMatch(/^\d{2}:\d{2}/);
            else expect(sent.dueTime).toBeNull();
            await expect(due.getByRole('group')).toHaveCount(kind === 'DATED' ? 1 : 0);
            await expect(due.locator('input[type="date"]')).toBeVisible({ visible: kind === 'DATETIME' });
            await expect(due.locator('input[type="time"]')).toBeVisible({ visible: kind === 'DATETIME' });
            await page.reload();
            await row('期日確認A').click();
            await expect(select).toHaveText(DROPDOWN_LABELS[kind] ?? kind);
            const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
            expect(stored.ok).toBeTruthy();
            expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({
                ...sent, dueTime: sent.dueTime === null ? null : `${sent.dueTime}:00`,
            })]));
        }
        expect(updates).toHaveLength(3);
    });

    test(`ToDo登録の期日・優先度と再描画後の選択を維持する (${width}px)`, async ({ page, account, environment }) => {
        test.setTimeout(180_000);
        void account;
        await page.setViewportSize({ width, height: 1000 });
        await page.goto('/todolist');
        for (const [kind, priority] of [['NONE', 'HIGH'], ['DATED', 'MIDDLE'], ['DATETIME', 'LOW']]) {
            await page.getByRole('button', { name: '新規作成', exact: true }).click();
            const dialog = page.getByRole('dialog');
            const selects = dialog.getByRole('combobox');
            const due = selects.nth(0);
            const prioritySelect = selects.nth(1);
            await due.click();
            await expect(page.getByRole('option')).toHaveText(['なし', '日付', '日付＋時間']);
            await page.keyboard.press('Escape');
            await prioritySelect.click();
            await expect(page.getByRole('option')).toHaveText(['高', '中', '低']);
            await page.keyboard.press('Escape');
            if (kind === 'NONE') {
                await expect(due).toHaveText('なし');
                await expect(prioritySelect).toHaveText('高');
            }
            await verifyDropdown(dialog.locator('label').filter({ hasText: /^期日$/ }), due);
            await verifyDropdown(dialog.locator('label').filter({ hasText: /^優先度$/ }), prioritySelect);
            const id = await due.getAttribute('id');
            await selectDropdownOption(due, DROPDOWN_LABELS[kind] ?? kind);
            await selectDropdownOption(prioritySelect, DROPDOWN_LABELS[priority]);
            const title = `登録${kind}`;
            await dialog.getByLabel('タスク名', { exact: true }).fill(title);
            await expect(due).toHaveAttribute('id', id!);
            await expect(due).toHaveText(DROPDOWN_LABELS[kind] ?? kind);
            await expect(prioritySelect).toHaveText(DROPDOWN_LABELS[priority] ?? priority);
            await expect(dialog.getByRole('combobox', { name: '期日', exact: false })).toHaveText(DROPDOWN_LABELS[kind] ?? kind);
            await expect(dialog.getByRole('combobox', { name: '優先度', exact: false })).toHaveText(DROPDOWN_LABELS[priority] ?? priority);
            if (kind === 'DATED') {
                for (const [name, value] of [['Month', '12'], ['Day', '20'], ['Year', '2026']]) {
                    const section = dialog.getByRole('spinbutton', { name, exact: true });
                    await section.click();
                    await section.pressSequentially(value);
                }
                const picker = dialog.getByRole('group');
                const bounds = (await picker.boundingBox())!;
                expect(bounds.x).toBeGreaterThanOrEqual(0);
                expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
                await picker.getByRole('button', { name: /Choose date/ }).click();
                await expect(page.getByRole('grid')).toBeVisible();
                await page.keyboard.press('Escape');
                await expect(page.getByRole('grid')).toHaveCount(0);
                await expect(dialog).toBeVisible();
                await expect(dialog).toHaveCSS('opacity', '1');
                await expect(dialog.getByRole('spinbutton', { name: 'Year', exact: true })).toHaveText('2026');
            }
            if (kind === 'DATETIME') await dialog.locator('input[type="date"]').fill('2026-12-20');
            if (kind === 'DATETIME') await dialog.locator('input[type="time"]').fill('14:35');
            await due.focus();
            await due.press('Tab');
            await expect(kind === 'NONE' ? prioritySelect : kind === 'DATED' ? dialog.getByRole('spinbutton').first() : dialog.locator('input[type="date"]')).toBeFocused();
            const saved = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/todolist/register` && response.request().method() === 'POST');
            await dialog.getByRole('button', { name: '登録', exact: true }).click();
            const response = await saved;
            expect(response.ok()).toBeTruthy();
            const expected = { title, dueKind: kind, priority, dueDate: kind === 'NONE' ? null : '2026-12-20', dueTime: kind === 'DATETIME' ? '14:35' : null };
            expect(response.request().postDataJSON()).toEqual(expect.objectContaining(expected));
            await page.reload();
            await expect(page.locator('.todolabel-title').filter({ hasText: title })).toBeVisible();
            const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
            expect(stored.ok).toBeTruthy();
            expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ ...expected, dueTime: kind === 'DATETIME' ? '14:35:00' : null })]));
        }
    });
}
