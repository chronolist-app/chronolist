import { selectDropdownOption } from './dropdown';
import { test, expect, requestFromBrowser } from './fixtures';

test('ToDoの日付draft・確定保存・空欄補完と登録クリックを維持する', async ({ page, account, environment }) => {
    test.setTimeout(120_000);
    void account;
    await page.setViewportSize({ width: 1280, height: 1000 });
    for (const [title, dueDate] of [['draftA', '2026-12-15'], ['draftB', '2027-01-20']]) {
        expect((await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', {
            title, dueKind: 'DATED', dueDate, dueTime: null, priority: 'HIGH', isCompleted: false, memo: null,
        })).ok).toBeTruthy();
    }
    const updates: Record<string, unknown>[] = [];
    page.on('request', request => {
        if (request.url().endsWith('/api/todolist/update') && request.method() === 'PUT') updates.push(request.postDataJSON());
    });
    await page.goto('/todolist');
    const row = (title: string) => page.locator('.todolabel-title').filter({ hasText: title });
    const picker = page.locator('.task-detail-display-due').getByRole('group');
    const day = picker.getByRole('spinbutton', { name: '日', exact: true });
    await row('draftA').click();
    await day.click();
    await day.press('Backspace');
    expect(updates).toHaveLength(0);
    await row('draftB').click();
    await expect(day).toHaveText('20');
    expect(updates).toHaveLength(0);
    const saved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await day.click();
    await day.pressSequentially('21');
    expect(updates).toHaveLength(0);
    await picker.getByRole('spinbutton', { name: '年', exact: true }).press('Enter');
    expect((await saved).ok()).toBeTruthy();
    await page.locator('.task-detail-display-due [role="combobox"]').focus();
    await expect.poll(() => updates.length).toBe(1);
    expect(updates[0]).toEqual(expect.objectContaining({ title: 'draftB', dueDate: '2027-01-21' }));
    expect(updates.some(update => update.dueDate === '2027-01-02')).toBeFalsy();
    const year = picker.getByRole('spinbutton', { name: '年', exact: true });
    await year.click();
    await year.pressSequentially('2028');
    expect(updates).toHaveLength(1);
    const yearSaved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await year.press('Escape');
    expect((await yearSaved).ok()).toBeTruthy();
    expect(updates).toHaveLength(2);
    expect(updates.at(-1)).toEqual(expect.objectContaining({ dueDate: '2028-01-21' }));
    await year.press('Enter');
    await page.locator('.task-detail-display-due [role="combobox"]').focus();
    expect(updates).toHaveLength(2);
    await row('draftA').click();
    await day.click();
    await day.pressSequentially('25');
    expect(updates).toHaveLength(2);
    const switched = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await row('draftB').click();
    expect((await switched).ok()).toBeTruthy();
    await expect(day).toHaveText('21');
    expect(updates).toHaveLength(3);
    expect(updates.at(-1)).toEqual(expect.objectContaining({ title: 'draftA', dueDate: '2026-12-25' }));
    await row('draftA').click();
    await expect(day).toHaveText('25');
    for (const [name, value] of [['月', '02'], ['日', '30']]) {
        const section = picker.getByRole('spinbutton', { name, exact: true });
        await section.click();
        await section.pressSequentially(value);
    }
    await row('draftB').click();
    await expect(day).toHaveText('21');
    expect(updates).toHaveLength(3);
    await picker.getByRole('button', { name: /日付を選択してください/ }).click();
    const calendarSaved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await page.getByRole('gridcell', { name: '22', exact: true }).click();
    expect((await calendarSaved).ok()).toBeTruthy();
    expect(updates.at(-1)).toEqual(expect.objectContaining({ dueDate: '2028-01-22' }));
    await page.locator('.task-detail-display-due [role="combobox"]').focus();
    expect(updates).toHaveLength(4);
    for (const [name, value] of [['月', '02'], ['日', '30']]) {
        const section = picker.getByRole('spinbutton', { name, exact: true });
        await section.click();
        await section.pressSequentially(value);
    }
    await year.press('Enter');
    expect(updates).toHaveLength(4);
    const today = await page.evaluate(() => {
        const date = new Date();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    });
    await day.click();
    await day.press('Backspace');
    expect(updates).toHaveLength(4);
    const filled = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await picker.getByRole('spinbutton', { name: '年', exact: true }).press('Enter');
    expect((await filled).ok()).toBeTruthy();
    expect(updates.at(-1)).toEqual(expect.objectContaining({ title: 'draftB', dueDate: today }));
    await day.click();
    await day.pressSequentially('29');
    const kind = page.locator('.task-detail-display-due [role="combobox"]');
    const kindSaved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await selectDropdownOption(kind, 'なし');
    expect((await kindSaved).ok()).toBeTruthy();
    expect(updates).toHaveLength(6);
    expect(updates.at(-1)).toEqual(expect.objectContaining({ dueKind: 'NONE', dueDate: null, dueTime: null }));
    const datedSaved = page.waitForResponse(response => response.url().endsWith('/api/todolist/update') && response.request().method() === 'PUT');
    await selectDropdownOption(kind, '日付');
    expect((await datedSaved).ok()).toBeTruthy();
    expect(updates).toHaveLength(7);
    await page.getByRole('button', { name: '新規作成', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('タスク名', { exact: true }).fill('空欄登録');
    await selectDropdownOption(dialog.getByRole('combobox', { name: '期日', exact: false }), '日付');
    await dialog.getByRole('spinbutton', { name: '日', exact: true }).click();
    await dialog.getByRole('spinbutton', { name: '日', exact: true }).press('Backspace');
    const registered = page.waitForResponse(response => response.url().endsWith('/api/todolist/register') && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: '登録', exact: true }).click();
    const response = await registered;
    expect(response.ok()).toBeTruthy();
    expect(response.request().postDataJSON()).toEqual(expect.objectContaining({ dueKind: 'DATED', dueDate: today, dueTime: null }));
    await page.reload();
    await row('draftB').click();
    await expect(day).toHaveText(today.slice(-2));
    const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
    expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ title: 'draftA', dueDate: '2026-12-25' })]));
    expect(stored.body).toEqual(expect.arrayContaining(['draftB', '空欄登録'].map(title => expect.objectContaining({ title, dueDate: today, dueTime: null }))));
});
