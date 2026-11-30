import type { Locator } from '@playwright/test';
import { test, expect, requestFromBrowser } from './fixtures';

/** 外部ラベルの接続とフォーカス、欄の領域内への収まりを確認する。 */
async function verifyDropdown(label: Locator, select: Locator) {
    expect(await label.evaluate(element => (element as HTMLLabelElement).control?.tagName)).toBe('SELECT');
    await label.click();
    await expect(select).toBeFocused();
    expect(await select.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        const parent = element.parentElement!.parentElement!.getBoundingClientRect();
        return bounds.left >= parent.left - 1 && bounds.right <= parent.right + 1 && bounds.right <= innerWidth;
    })).toBeTruthy();
}

for (const width of [375, 1280]) {
    test(`ToDo期日種別の同期・更新を維持する (${width}px)`, async ({ page, account, environment }) => {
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
        const select = due.locator('select');
        const row = (title: string) => page.locator('.todolabel').filter({ hasText: title }).locator('.todolabel-title');
        await expect(select).toHaveValue('NONE');
        await verifyDropdown(due.locator('label'), select);
        await select.selectOption('DATED');
        await expect(select).toHaveValue('NONE');
        for (const [title, kind] of [['期日確認A', 'NONE'], ['期日確認B', 'DATETIME'], ['期日確認A', 'NONE']]) {
            await row(title).click();
            await expect(select).toHaveValue(kind);
        }
        expect(updates).toHaveLength(0);
        await expect(select.locator('option:not([hidden])')).toHaveText(['なし', '日付', '日付＋時間']);
        for (const kind of ['DATED', 'DATETIME', 'NONE']) {
            const saved = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/todolist/update` && response.request().method() === 'PUT');
            await select.focus();
            await select.press(kind === 'NONE' ? 'Home' : kind === 'DATED' ? 'ArrowDown' : 'End');
            await select.press('Enter');
            expect((await saved).ok()).toBeTruthy();
            await expect(select).toHaveValue(kind);
            const sent = updates.at(-1)!;
            expect(sent.dueKind).toBe(kind);
            if (kind === 'NONE') expect(sent.dueDate).toBeNull();
            else expect(sent.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            if (kind === 'DATETIME') expect(sent.dueTime).toMatch(/^\d{2}:\d{2}/);
            else expect(sent.dueTime).toBeNull();
            await expect(due.locator('input[type="date"]')).toBeVisible({ visible: kind !== 'NONE' });
            await expect(due.locator('input[type="time"]')).toBeVisible({ visible: kind === 'DATETIME' });
            await page.reload();
            await row('期日確認A').click();
            await expect(select).toHaveValue(kind);
            const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
            expect(stored.ok).toBeTruthy();
            expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({
                ...sent, dueTime: sent.dueTime === null ? null : `${sent.dueTime}:00`,
            })]));
        }
        expect(updates).toHaveLength(3);
    });

    test(`ToDo登録の期日・優先度と再描画後の選択を維持する (${width}px)`, async ({ page, account, environment }) => {
        void account;
        await page.setViewportSize({ width, height: 1000 });
        await page.goto('/todolist');
        for (const [kind, priority] of [['NONE', 'HIGH'], ['DATED', 'MIDDLE'], ['DATETIME', 'LOW']]) {
            await page.getByRole('button', { name: '新規作成', exact: true }).click();
            const dialog = page.getByRole('dialog');
            const selects = dialog.locator('select');
            const due = selects.nth(0);
            const prioritySelect = selects.nth(1);
            await expect(due.locator('option:not([hidden])')).toHaveText(['なし', '日付', '日付＋時間']);
            await expect(prioritySelect.locator('option:not([hidden])')).toHaveText(['高', '中', '低']);
            if (kind === 'NONE') {
                await expect(due).toHaveValue('NONE');
                await expect(prioritySelect).toHaveValue('HIGH');
            }
            await verifyDropdown(dialog.locator('label').filter({ hasText: /^期日$/ }), due);
            await verifyDropdown(dialog.locator('label').filter({ hasText: /^優先度$/ }), prioritySelect);
            const id = await due.getAttribute('id');
            await due.selectOption(kind);
            await prioritySelect.focus();
            await prioritySelect.press('Home');
            if (priority !== 'HIGH') await prioritySelect.press(priority === 'MIDDLE' ? 'ArrowDown' : 'End');
            await prioritySelect.press('Enter');
            const title = `登録${kind}`;
            await dialog.getByLabel('タスク名', { exact: true }).fill(title);
            await expect(due).toHaveAttribute('id', id!);
            await expect(due).toHaveValue(kind);
            await expect(prioritySelect).toHaveValue(priority);
            await expect(dialog.getByRole('combobox', { name: '期日', exact: true })).toHaveValue(kind);
            await expect(dialog.getByRole('combobox', { name: '優先度', exact: true })).toHaveValue(priority);
            if (kind !== 'NONE') await dialog.locator('input[type="date"]').fill('2026-12-20');
            if (kind === 'DATETIME') await dialog.locator('input[type="time"]').fill('14:35');
            await due.focus();
            await due.press('Tab');
            await expect(kind === 'NONE' ? prioritySelect : dialog.locator('input[type="date"]')).toBeFocused();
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
