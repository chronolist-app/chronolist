import { test, expect, requestFromBrowser } from './fixtures';

test('ToDoの一覧・詳細の完了状態と選択・保存が同期する (1280px)', async ({ page, account, environment }) => {
    void account;
    await page.setViewportSize({ width: 1280, height: 1000 });
    const titleA = '未完了タスクA';
    const titleB = '完了済みタスクB';
    for (const [title, isCompleted] of [[titleA, false], [titleB, true]] as const) {
        const registered = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', {
            title, isCompleted, dueKind: 'NONE', dueDate: null, dueTime: null, priority: 'HIGH', memo: null,
        });
        expect(registered.ok).toBeTruthy();
    }
    const initial = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
    expect(initial.ok).toBeTruthy();
    const taskA = (initial.body as { id: number; title: string }[]).find(task => task.title === titleA)!;
    await page.goto('/todolist');
    const rowA = page.locator('.todolabel').filter({ hasText: titleA });
    const rowB = page.locator('.todolabel').filter({ hasText: titleB });
    const detail = page.locator('#task-detail-display');
    const detailCheckbox = detail.getByRole('checkbox', { name: '完了', exact: true });
    const updates: unknown[] = [];
    page.on('request', request => {
        if (request.url() === `${environment.apiBaseURL}/api/todolist/update/status` && request.method() === 'PUT') {
            updates.push(request.postDataJSON());
        }
    });

    await rowB.locator('.todolabel-title').click();
    await expect(detailCheckbox).toBeChecked();
    const completed = page.waitForResponse(response => response.url().endsWith('/api/todolist/update/status') && response.request().method() === 'PUT');
    await rowA.getByRole('checkbox', { name: `${titleA}の完了`, exact: true }).click();
    expect((await completed).ok()).toBeTruthy();
    await expect(rowA).toHaveClass(/\bselected-label\b/);
    await expect(detail.locator('.task-detail-display-title')).toHaveText(titleA);
    await expect(rowA.getByRole('checkbox')).toBeChecked();
    await expect(detailCheckbox).toBeChecked();
    await expect(rowA.locator('.todolabel-title')).toHaveCSS('text-decoration-line', 'line-through');
    expect(updates).toEqual([{ id: taskA.id, isCompleted: true }]);

    const reopened = page.waitForResponse(response => response.url().endsWith('/api/todolist/update/status') && response.request().method() === 'PUT');
    await detailCheckbox.click();
    expect((await reopened).ok()).toBeTruthy();
    await expect(rowA.getByRole('checkbox')).not.toBeChecked();
    await expect(detailCheckbox).not.toBeChecked();
    await expect(rowA.locator('.todolabel-title')).toHaveCSS('text-decoration-line', 'none');
    expect(updates).toEqual([{ id: taskA.id, isCompleted: true }, { id: taskA.id, isCompleted: false }]);

    await rowB.locator('.todolabel-title').click();
    await expect(detailCheckbox).toBeChecked();
    await rowA.locator('.todolabel-title').click();
    await expect(detailCheckbox).not.toBeChecked();
    await page.reload();
    await expect(rowA.getByRole('checkbox')).not.toBeChecked();
    await expect(rowB.getByRole('checkbox')).toBeChecked();
    const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
    expect(stored.ok).toBeTruthy();
    expect(stored.body).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: taskA.id, title: titleA, isCompleted: false }),
        expect.objectContaining({ title: titleB, isCompleted: true }),
    ]));
    expect(updates).toHaveLength(2);
});
