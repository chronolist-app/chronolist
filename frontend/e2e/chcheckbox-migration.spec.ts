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
    await expect(rowA).toHaveAttribute('aria-selected', 'true');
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
    // 画像のload完了ではなく、再読込後のタスク表示と実APIの保存結果を待つ。
    await page.reload({ waitUntil: 'domcontentloaded' });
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

test('ToDoの固定ヘッダーと操作ボタンを保って最終行へスクロールできる (1280px)', async ({ page, account, environment }) => {
    void account;
    await page.setViewportSize({ width: 1280, height: 720 });
    const titles = Array.from({ length: 30 }, (_, index) => `スクロール確認タスク${String(index).padStart(2, '0')}`);
    for (const title of titles) {
        expect((await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', {
            title, isCompleted: false, dueKind: 'NONE', dueDate: null, dueTime: null, priority: 'HIGH', memo: null,
        })).ok).toBeTruthy();
    }
    await page.goto('/todolist');
    const container = page.locator('.todotable');
    const lastRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: titles[29], exact: true }) });
    await expect(lastRow).toHaveCount(1);
    const header = page.getByRole('columnheader', { name: 'タイトル', exact: true });
    const button = page.getByRole('button', { name: '新規作成', exact: true });
    const before = { header: (await header.boundingBox())!, button: (await button.boundingBox())!, container: (await container.boundingBox())! };
    expect(await container.evaluate(element => element.scrollHeight > element.clientHeight)).toBeTruthy();
    // 行数によってページや親領域が縦に押し広げられていないことを確認する。
    const ancestorsFit = () => container.evaluate(element => {
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            if (parent.scrollHeight > parent.clientHeight + 1) return false;
        }
        return true;
    });
    expect(await ancestorsFit()).toBeTruthy();
    await container.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await expect.poll(() => container.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    expect(Math.abs((await header.boundingBox())!.y - before.header.y)).toBeLessThanOrEqual(1);
    expect(Math.abs((await button.boundingBox())!.y - before.button.y)).toBeLessThanOrEqual(1);
    await expect(lastRow).toBeInViewport();
    await lastRow.getByRole('cell', { name: titles[29], exact: true }).click();
    await expect(lastRow).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#task-detail-display .task-detail-display-title')).toHaveText(titles[29]);
    expect(await ancestorsFit()).toBeTruthy();
    await page.setViewportSize({ width: 1280, height: 1000 });
    await expect.poll(async () => (await container.boundingBox())!.height).toBeGreaterThan(before.container.height);
    const taller = (await container.boundingBox())!;
    expect(taller.y + taller.height).toBeLessThanOrEqual(1001);
    expect(await ancestorsFit()).toBeTruthy();
});
