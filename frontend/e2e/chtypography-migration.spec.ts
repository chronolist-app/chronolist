import type { Locator } from '@playwright/test';
import { test, expect, requestFromBrowser, submitTodoDraft } from './fixtures';

/** 編集欄が隣接操作と重ならず、年月日を通常のクリックで操作できることを確認する。 */
async function expectDateLayout(dateInput: Locator, time: Locator, panel: Locator) {
    await dateInput.scrollIntoViewIfNeeded();
    const dateBox = (await dateInput.boundingBox())!;
    const timeBox = (await time.boundingBox())!;
    const panelBox = (await panel.boundingBox())!;
    expect.soft(dateBox.x).toBeGreaterThanOrEqual(panelBox.x - 1);
    expect.soft(dateBox.x + dateBox.width).toBeLessThanOrEqual(timeBox.x + 1);
    expect.soft(timeBox.x + timeBox.width).toBeLessThanOrEqual(panelBox.x + panelBox.width + 1);
    expect.soft(Math.abs(dateBox.y + dateBox.height / 2 - timeBox.y - timeBox.height / 2)).toBeLessThan(2);
    for (const section of await dateInput.getByRole('spinbutton').all()) await section.click();
    await dateInput.getByRole('button', { name: /Choose date/ }).click({ trial: true });
}

/** 移行前後の実DOM・文字書式・配置をテスト成果物へ残す。 */
async function typographySnapshot(locator: Locator) {
    return locator.evaluateAll(elements => elements.map(element => {
        const css = getComputedStyle(element);
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let textNode = walker.nextNode();
        while (textNode && !textNode.textContent?.trim()) textNode = walker.nextNode();
        const textStyle = getComputedStyle(textNode?.parentElement ?? element);
        const rect = element.getBoundingClientRect();
        const parent = element.parentElement!.getBoundingClientRect();
        return {
            text: element.textContent, tag: element.tagName,
            font: [css.fontFamily, css.fontSize, css.fontWeight, css.lineHeight, css.letterSpacing],
            color: css.color,
            textFont: [textStyle.fontFamily, textStyle.fontSize, textStyle.fontWeight, textStyle.lineHeight, textStyle.letterSpacing, textStyle.color],
            textDecoration: css.textDecorationLine,
            margin: css.margin, padding: css.padding, writingMode: css.writingMode,
            whiteSpace: css.whiteSpace, overflowWrap: css.overflowWrap,
            gridArea: css.gridArea, position: css.position, top: css.top,
            borderTop: css.borderTop, width: rect.width, height: rect.height,
            leftInParent: rect.left - parent.left, topInParent: rect.top - parent.top,
            scrollWidth: element.scrollWidth, clientWidth: element.clientWidth,
        };
    }));
}

test.describe('TimeBlocking', () => {
    for (const width of [375, 1280]) {
        test(`文字表示・読み込み・通常終日予定・詳細を維持する (${width}px)`, async ({ page, account, environment }) => {
            void account;
            await page.setViewportSize({ width, height: 1000 });
            const date = '2026-01-15';
            const timedTitle = '通常予定の長い日本語タイトル';
            const allDayTitle = '終日予定の長い日本語タイトル';
            const memo = `改行前の日本語メモ\n改行後の日本語メモ\n${'LongMemoWithoutSpaces'.repeat(12)}`;
            for (const event of [
                { kind: 'DATED', startAt: `${date}T09:00:00`, endAt: `${date}T10:00:00`, startDate: null, endDate: null, title: timedTitle },
                { kind: 'ALL_DAY', startAt: null, endAt: null, startDate: date, endDate: '2026-01-16', title: allDayTitle },
            ]) {
                const registered = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/register', { ...event, color: 'BLUE', memo });
                expect(registered.ok).toBeTruthy();
            }
            const table = await requestFromBrowser(page, environment.apiBaseURL, '/timeblocking/timeTable/createAt', { date });
            expect(table.ok).toBeTruthy();

            // 応答を作らず実APIへの送信を保留し、読み込み状態の確認後に続行する。
            let release!: () => void;
            const gate = new Promise<void>(resolve => { release = resolve; });
            const heldURLs = [
                `${environment.apiBaseURL}/api/scheduler/getEvents/${date}/${date}`,
                `${environment.apiBaseURL}/api/timeblocking/timeBlock/getHoldBlocks`,
            ];
            for (const url of heldURLs) await page.route(url, async route => { await gate; await route.continue(); });
            const samples: Record<string, Awaited<ReturnType<typeof typographySnapshot>>> = {};
            await page.goto(`/timeblocking?date=${date}`);
            try {
                const scheduleStatus = page.getByRole('status').filter({ hasText: '予定を読み込み中…' });
                const holdStatus = page.getByRole('status').filter({ hasText: 'HOLDブロックを読み込み中…' });
                await expect(scheduleStatus).toHaveCount(1);
                await expect(holdStatus).toHaveCount(1);
                await expect(scheduleStatus).toHaveJSProperty('tagName', 'P');
                await expect(scheduleStatus).toHaveCSS('font-size', '14px');
                await expect(scheduleStatus).toHaveCSS('padding-left', '4px');
                await expect(holdStatus.locator('p')).toHaveCSS('font-size', '16px');
                expect(await holdStatus.getByRole('status').count()).toBe(0);
                samples.scheduleStatus = await typographySnapshot(scheduleStatus);
                samples.regionStatus = await typographySnapshot(holdStatus.locator('p'));
            } finally {
                release();
            }
            const schedule = page.getByRole('region', { name: '予定', exact: true });
            await expect(schedule).toHaveAttribute('aria-busy', 'false');
            await expect(page.getByLabel('HOLDブロック', { exact: true })).toHaveAttribute('aria-busy', 'false');
            await page.getByRole('button', { name: 'タイムブロックを追加', exact: true }).click();
            const createDialog = page.getByRole('dialog');
            await createDialog.getByLabel('ブロック名', { exact: true }).fill('移行確認ブロック');
            const blockSaved = page.waitForResponse(response => response.url().endsWith('/api/timeblocking/timeBlock/register'));
            await createDialog.getByRole('button', { name: '作成', exact: true }).click();
            expect((await blockSaved).ok()).toBeTruthy();
            await expect(createDialog).toHaveCount(0);
            await expect(page.getByLabel('HOLDブロック', { exact: true }).getByRole('heading', { name: '移行確認ブロック', exact: true })).toBeVisible();
            const dateText = page.getByText(date, { exact: true });
            await expect(dateText).toHaveJSProperty('tagName', 'P');
            await expect(dateText).toHaveCSS('font-size', '30px');
            await expect(dateText).toHaveCSS('line-height', '45px');
            samples.date = await typographySnapshot(dateText);
            for (const name of ['予定', 'タイムブロック']) {
                const heading = page.getByRole('heading', { name, level: 2, exact: true });
                await expect(heading).toHaveCSS('font-size', '14px');
                await expect(heading).toHaveCSS('font-weight', '500');
                await expect(heading).toHaveCSS('overflow-wrap', 'anywhere');
                await expect(heading).toHaveCSS('padding-left', name === '予定' && width === 375 ? '0px' : '4px');
                samples[name] = await typographySnapshot(heading);
            }
            for (const [time, tag, size, top] of [['00:00', 'P', '14px', 0], ['00:30', 'SPAN', '12px', 2000 / 48]] as const) {
                const legend = page.getByText(time, { exact: true });
                await expect(legend).toHaveJSProperty('tagName', tag);
                await expect(legend).toHaveCSS('font-size', size);
                await expect(legend).toHaveCSS('writing-mode', 'horizontal-tb');
                await expect(legend).toHaveCSS('position', 'relative');
                await expect(legend).toHaveCSS('border-top-width', '1px');
                await expect(legend).toHaveCSS('border-top-style', 'solid');
                expect(await legend.evaluate(element => parseFloat(getComputedStyle(element).top))).toBeCloseTo(top, 3);
                samples[time] = await typographySnapshot(legend);
            }
            for (const [title, allDay] of [[timedTitle, false], [allDayTitle, true]] as const) {
                const event = schedule.getByRole('button', { name: title, exact: true });
                const text = event.locator('span');
                await expect(text).toHaveCSS('font-size', '14px');
                await expect(text).toHaveCSS('padding-left', '4px');
                await expect(text).toHaveCSS('overflow-wrap', 'anywhere');
                expect(await text.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
                expect(await event.evaluate(element => parseFloat(getComputedStyle(element).top))).toBeCloseTo(allDay ? 0 : 750, 3);
                // Chromiumのレイアウト寸法は1/64px単位へ丸められる。
                const eventHeight = await event.evaluate(element => parseFloat(getComputedStyle(element).height));
                expect(Math.abs(eventHeight - (allDay ? 2000 : 2000 / 24))).toBeLessThan(1 / 64);
                samples[`${allDay ? 'allDay' : 'timed'}Event`] = await typographySnapshot(event);
                samples[`${allDay ? 'allDay' : 'timed'}Title`] = await typographySnapshot(text);
                await event.click({ position: { x: 2, y: 2 } });
                const dialog = page.getByRole('dialog', { name: title, exact: true });
                await expect(dialog).toBeVisible();
                await expect(dialog.locator('dt')).toHaveText(['開始', '終了', 'カラー', 'メモ']);
                for (const term of await dialog.locator('dt').all()) await expect(term).toHaveCSS('font-weight', '500');
                const description = dialog.locator('dd');
                await expect(description).toHaveCount(4);
                await expect(description.last()).toHaveText(memo);
                await expect(description.last()).toHaveCSS('white-space', 'pre-wrap');
                await expect(description.last()).toHaveCSS('overflow-wrap', 'anywhere');
                expect(await description.last().evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
                await expect(description.first()).toHaveText(allDay ? date : `${date} 09:00:00`);
                await expect(description.nth(1)).toHaveText(allDay ? date : `${date} 10:00:00`);
                samples[`${allDay ? 'allDay' : 'timed'}Terms`] = await typographySnapshot(dialog.locator('dt'));
                samples[`${allDay ? 'allDay' : 'timed'}Descriptions`] = await typographySnapshot(description);
                if (allDay) {
                    const label = dialog.getByText('終日', { exact: true });
                    await expect(label).toHaveJSProperty('tagName', 'P');
                    await expect(label).toHaveCSS('font-size', '16px');
                    samples.allDayLabel = await typographySnapshot(label);
                }
                const edit = dialog.getByRole('link', { name: 'スケジューラで編集', exact: true });
                await expect(edit).toHaveAttribute('href', '/scheduler');
                if (allDay) {
                    await edit.click();
                    await expect(page).toHaveURL(/\/scheduler$/);
                    await expect(page.getByRole('heading', { name: title, level: 2, exact: true })).toBeVisible();
                } else {
                    await dialog.getByRole('button', { name: '閉じる', exact: true }).click();
                    await expect(dialog).toHaveCount(0);
                }
            }
            await test.info().attach('timeblocking-typography.json', { body: JSON.stringify(samples, null, 2), contentType: 'application/json' });
        });
    }
});

test.describe('ToDo', () => {
    for (const width of [375, 1280]) {
        test(`一覧・詳細・期日・登録・完了・削除の文字表示を維持する (${width}px)`, async ({ page, account, environment }) => {
            test.setTimeout(180_000);
            // ランダムな初期タスク名がflexの最小幅へ影響しないよう、比較用データだけに揃える。
            const seeded = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
            const initial = (seeded.body as { id: number; title: string }[]).find(task => task.title === account.seedTitle)!;
            expect(initial).toBeDefined();
            const cleared = await page.evaluate(async ({ apiBaseURL, id }) => {
                const csrf = await fetch(`${apiBaseURL}/api/csrf`, { credentials: 'include' });
                const { token, headerName } = await csrf.json();
                const response = await fetch(`${apiBaseURL}/api/todolist/delete`, {
                    method: 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json', [headerName]: token }, body: JSON.stringify({ ids: [id] }),
                });
                return response.ok;
            }, { apiBaseURL: environment.apiBaseURL, id: initial.id });
            expect(cleared).toBeTruthy();
            const tasks = [
                { title: '通常タスク', dueKind: 'NONE', dueDate: null, dueTime: null, priority: 'HIGH', isCompleted: false },
                { title: '長い日本語のタスク名を折り返して表示する'.repeat(2), dueKind: 'DATED', dueDate: '2026-01-15', dueTime: null, priority: 'MIDDLE', isCompleted: false },
                { title: '日時タスク', dueKind: 'DATETIME', dueDate: '2026-01-15', dueTime: '09:30', priority: 'LOW', isCompleted: false },
                { title: '完了済みタスク', dueKind: 'NONE', dueDate: null, dueTime: null, priority: 'MIDDLE', isCompleted: true },
            ];
            for (const task of tasks) expect((await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', { ...task, memo: null })).ok).toBeTruthy();
            await page.setViewportSize({ width, height: 1000 });
            await page.goto('/todolist');
            const row = (title: string) => page.locator('.todolabel').filter({ hasText: title });
            await expect(row(tasks[0].title)).toBeVisible();
            const samples: Record<string, Awaited<ReturnType<typeof typographySnapshot>>> = {};
            samples.headers = await typographySnapshot(page.getByRole('columnheader'));
            await expect(page.locator('#todolist-page')).toHaveCSS('font-size', '20px');
            samples.layout = (await typographySnapshot(page.locator('#todolist-page'))).map(item => ({ ...item, text: '' }));
            for (const [index, task] of tasks.entries()) {
                const cells = row(task.title).locator('.todolabel-title, .todolabel-priority, .todolabel-due');
                samples[`row${index}`] = await typographySnapshot(cells);
                await expect(row(task.title).locator('.todolabel-title')).toHaveCSS('font-size', '20px');
                expect(await row(task.title).locator('.todolabel-title').evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
                if (task.isCompleted) for (const cell of await cells.all()) await expect(cell).toHaveCSS('text-decoration-line', 'line-through');
                await row(task.title).locator('.todolabel-title').click();
                const detail = page.locator('#task-detail-display');
                await expect(detail.locator('.task-detail-display-title')).toHaveText(task.title);
                samples[`detail${index}`] = await typographySnapshot(detail.locator('.task-detail-display-title, .task-detail-display-due > label, .task-detail-display-priority > label, .task-detail-display-is-completed > label'));
                await expect(detail.locator('.task-detail-display-due select')).toHaveValue(task.dueKind);
                await expect(detail.locator('.task-detail-display-priority select')).toHaveValue(task.priority);
                if (task.dueKind === 'NONE') await expect(row(task.title).locator('.todolabel-due')).toHaveText('--:--');
                else await expect(row(task.title).locator('.todolabel-due')).toContainText('2026/01/15');
                if (task.dueKind === 'DATED') {
                    const date = detail.getByRole('group', { name: '期日の日付', exact: true });
                    await expect(date).toBeVisible();
                    const bounds = (await date.boundingBox())!;
                    const parent = (await detail.boundingBox())!;
                    expect(bounds.x).toBeGreaterThanOrEqual(parent.x);
                    expect(bounds.x + bounds.width).toBeLessThanOrEqual(parent.x + parent.width + 1);
                    for (const section of await date.getByRole('spinbutton').all()) await section.click();
                    samples.datedControl = await typographySnapshot(date);
                }
                if (task.dueKind === 'DATETIME') {
                    await expect(row(task.title).locator('.todolabel-due')).toContainText('09:30');
                    const date = detail.locator('input[type="date"]');
                    await expect(date).toHaveCSS('font-size', '20px');
                    await expect(detail.locator('.task-detail-display-due select')).toHaveCSS('font-size', '16px');
                    samples.detailControls = await typographySnapshot(detail.locator('.task-detail-display-due input, .task-detail-display-due select, .task-detail-display-priority select'));
                }
                expect(await detail.locator('.task-detail-display-priority > label').evaluate(element => (element as HTMLLabelElement).control === document.querySelector('.task-detail-display-priority select'))).toBeTruthy();
                expect(await detail.locator('.task-detail-display-due > label').evaluate(element => (element as HTMLLabelElement).control === document.querySelector('.task-detail-display-due select'))).toBeTruthy();
                for (const label of await detail.locator('.task-detail-display-is-completed > label').all()) {
                    expect(await label.evaluate(element => (element as HTMLLabelElement).control === null)).toBeTruthy();
                }
            }
            await page.getByRole('button', { name: '新規作成', exact: true }).click();
            const register = page.getByRole('dialog');
            await expect(register).toHaveCSS('opacity', '1');
            await expect(register.locator('.modal-dialog')).toHaveCSS('transform', 'none');
            samples.registerLabels = await typographySnapshot(register.locator('label'));
            for (const label of await register.locator('label').filter({ hasText: /^(期日|優先度)$/ }).all()) {
                expect(await label.evaluate(element => {
                    const target = (element as HTMLLabelElement).control;
                    return target?.tagName === 'SELECT' && target.id === (element as HTMLLabelElement).htmlFor;
                })).toBeTruthy();
            }
            await register.getByLabel('タスク名', { exact: true }).fill('新規登録タスク');
            await register.getByRole('combobox').nth(0).selectOption('DATETIME');
            await register.locator('input[type="date"]').fill('2026-02-03');
            await register.locator('input[type="time"]').fill('11:45');
            await register.getByRole('combobox').nth(1).selectOption('LOW');
            await submitTodoDraft(page, environment.apiBaseURL);
            await expect(register).toHaveCount(0);
            await page.reload();
            await expect(row('新規登録タスク').locator('.todolabel-due')).toContainText('2026/02/03');
            await expect(row('新規登録タスク').locator('.todolabel-due')).toContainText('11:45');
            await expect(row('新規登録タスク').locator('.todolabel-priority')).toHaveText('低');
            const completed = page.waitForResponse(response => response.url().endsWith('/api/todolist/update/status') && response.request().method() === 'PUT');
            await row(tasks[0].title).getByRole('checkbox').check();
            expect((await completed).ok()).toBeTruthy();
            await expect(row(tasks[0].title).locator('.todolabel-title')).toHaveCSS('text-decoration-line', 'line-through');
            samples.completed = await typographySnapshot(row(tasks[0].title).locator('.todolabel-title, .todolabel-priority, .todolabel-due'));
            await page.getByRole('button', { name: '一括削除', exact: true }).click();
            const deletion = page.getByRole('dialog');
            await expect(deletion).toHaveCSS('opacity', '1');
            await expect(deletion.locator('.modal-dialog')).toHaveCSS('transform', 'none');
            const confirmation = deletion.locator('p');
            await expect(confirmation).toHaveText('本当に完了済みタスクを全て削除しますか？');
            await expect(confirmation).toHaveCSS('margin-bottom', '16px');
            samples.deletion = await typographySnapshot(confirmation);
            const deleted = page.waitForResponse(response => response.url().endsWith('/api/todolist/delete') && response.request().method() === 'DELETE');
            await deletion.getByRole('button', { name: '削除', exact: true }).click();
            const response = await deleted;
            expect(response.ok()).toBeTruthy();
            expect(response.request().postDataJSON().ids).toHaveLength(2);
            await page.reload();
            await expect(row('新規登録タスク')).toBeVisible();
            await expect(row(tasks[0].title)).toHaveCount(0);
            await expect(row(tasks[3].title)).toHaveCount(0);
            await test.info().attach('todo-typography.json', { body: JSON.stringify(samples, null, 2), contentType: 'application/json' });
        });
    }
});

test.describe('Auth', () => {
    for (const width of [375, 1280]) {
        test(`認証の見出し・エラー・ログアウト通知を維持する (${width}px)`, async ({ page, account, environment }) => {
            await page.setViewportSize({ width, height: 1000 });
            const samples: Record<string, Awaited<ReturnType<typeof typographySnapshot>>> = {};
            const loggedOut = page.waitForResponse(response => response.url().endsWith('/api/logout') && response.request().method() === 'POST');
            await page.getByRole('button', { name: 'ログアウト', exact: true }).click();
            expect((await loggedOut).ok()).toBeTruthy();
            const logout = page.locator('div[style]').filter({ hasText: /^ログアウトしました$/ });
            await expect(logout).toHaveCSS('color', 'rgb(0, 0, 255)');
            await expect(logout).not.toHaveAttribute('role');
            samples.logout = await typographySnapshot(logout);
            await page.goto('/login');
            const heading = page.getByRole('heading', { name: 'ログイン画面', level: 1, exact: true });
            samples.loginHeading = await typographySnapshot(heading);
            await expect(heading).toHaveCSS('font-size', width === 375 ? '27.625px' : '40px');
            await expect(page.getByRole('alert')).toHaveCount(0);
            const login = page.locator('input[name="login_id"]');
            const password = page.locator('input[name="password"]');
            for (const input of [login, password]) {
                const id = await input.getAttribute('id');
                await expect(page.locator(`label[for="${id}"]`)).toBeVisible();
                await expect(input).toHaveJSProperty('required', true);
            }
            await login.fill(account.loginId);
            await password.fill('WrongPassword123');
            const failed = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/login` && response.request().method() === 'POST');
            await page.getByRole('button', { name: 'APIログイン', exact: true }).click();
            expect((await failed).status()).toBe(401);
            const error = page.getByRole('alert');
            await expect(error).toHaveText('ログインIDまたはパスワードが違います');
            await expect(error).toHaveCSS('color', 'rgb(255, 0, 0)');
            samples.loginError = await typographySnapshot(error);
            await password.fill(account.password);
            const succeeded = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/login` && response.request().method() === 'POST');
            await page.getByRole('button', { name: 'APIログイン', exact: true }).click();
            expect((await succeeded).ok()).toBeTruthy();
            await expect(page).toHaveURL(`${environment.baseURL}/`);
            const logoutAgain = page.waitForResponse(response => response.url().endsWith('/api/logout') && response.request().method() === 'POST');
            await page.getByRole('button', { name: 'ログアウト', exact: true }).click();
            expect((await logoutAgain).ok()).toBeTruthy();
            await page.goto('/signup');
            const signupHeading = page.getByRole('heading', { name: '新規登録', level: 1, exact: true });
            samples.signupHeading = await typographySnapshot(signupHeading);
            await page.getByLabel('ログインID', { exact: true }).fill(account.loginId);
            await page.getByLabel('パスワード', { exact: true }).fill(account.password);
            const duplicate = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/signup` && response.request().method() === 'POST');
            await page.getByRole('button', { name: 'サインアップ', exact: true }).click();
            expect((await duplicate).ok()).toBeFalsy();
            const signupError = page.locator('p[style]').filter({ hasText: /^Some error happened!/ });
            await expect(signupError).toBeVisible();
            await expect(signupError).toHaveCSS('color', 'rgb(255, 0, 0)');
            await expect(signupError).toHaveCSS('margin-bottom', '16px');
            await expect(signupError).not.toHaveAttribute('role');
            samples.signupError = await typographySnapshot(signupError);
            await test.info().attach('auth-typography.json', { body: JSON.stringify(samples, null, 2), contentType: 'application/json' });
        });
    }
});

test.describe('Scheduler', () => {
    test('配置境界とデスクトップの選択・日付操作', async ({ page, account, environment }) => {
        void account;
        test.setTimeout(120_000);
        const month = await page.evaluate(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; });
        const date = `${month}-15`;
        expect((await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/register', {
            kind: 'DATED', startAt: `${date}T09:30:00`, endAt: `${date}T10:30:00`,
            startDate: null, endDate: null, title: '配置境界確認', color: 'BLUE', memo: '',
        })).ok).toBeTruthy();
        await page.goto('/scheduler');
        const event = page.locator('.fc-event').filter({ hasText: '配置境界確認' }).first();
        await event.click();
        const heading = page.getByRole('heading', { name: '配置境界確認', exact: true });
        const panel = heading.locator('..').locator('..').locator('..');
        const calendar = page.locator('.fc').locator('..').locator('..');
        const layouts: unknown[] = [];
        const saves: string[] = [];
        page.on('request', request => {
            if (request.url().endsWith('/api/scheduler/update') && request.method() === 'PUT') saves.push(request.url());
        });
        for (const width of [1600, 1280, 899, 900]) {
            await page.setViewportSize({ width, height: 1000 });
            await expect.poll(async () => {
                const calendarBox = (await calendar.boundingBox())!;
                const panelBox = (await panel.boundingBox())!;
                return width < 900 ? panelBox.y >= calendarBox.y + calendarBox.height - 1 : panelBox.x >= calendarBox.x + calendarBox.width - 1;
            }).toBeTruthy();
            const calendarBox = (await calendar.boundingBox())!;
            const panelBox = (await panel.boundingBox())!;
            if (width === 1600) expect(Math.abs(calendarBox.width / panelBox.width - 3)).toBeLessThan(0.05);
            else if (width >= 900) expect(panelBox.width).toBeGreaterThanOrEqual(360);
            else expect(Math.abs(calendarBox.width - panelBox.width)).toBeLessThan(2);
            const calendarContent = (await page.locator('.fc').boundingBox())!;
            expect(Math.abs(calendarContent.width - calendarBox.width)).toBeLessThan(2);
            await calendar.locator(`.fc-daygrid-day[data-date="${date}"] .fc-daygrid-day-frame`).click({ position: { x: 5, y: 5 } });
            const localDate = await page.evaluate(date => new Date(`${date}T00:00:00`).toLocaleDateString(), date);
            await page.getByText(localDate, { exact: true }).first().dblclick();
            const dateInput = page.getByRole('group');
            const time = page.locator('p').filter({ hasText: /^09:30$/ });
            await expectDateLayout(dateInput, time, panel);
            const content = await panel.evaluate(element => {
                const rect = element.getBoundingClientRect();
                const css = getComputedStyle(element);
                return { left: rect.x + element.clientLeft + parseFloat(css.paddingLeft), right: rect.x + element.clientLeft + element.clientWidth - parseFloat(css.paddingRight), width: element.clientWidth };
            });
            const dateBox = (await dateInput.boundingBox())!;
            const timeBox = (await time.boundingBox())!;
            expect(dateBox.x).toBeGreaterThanOrEqual(content.left - 1);
            expect(timeBox.x + timeBox.width).toBeLessThanOrEqual(content.right + 1);
            layouts.push({ width, calendarWidth: calendarBox.width, panelWidth: panelBox.width, content, date: dateBox, time: timeBox });
            // 空draftで編集を閉じるため、配置確認では保存要求が生じない。
            await dateInput.getByRole('spinbutton', { name: 'Day', exact: true }).press('Backspace');
            await page.keyboard.press('Enter');
            await expect(dateInput).toHaveCount(0);
        }
        // 月移動による選択解除と、戻った後の再選択を同じユーザー・予定で確認する。
        await page.locator('.fc-next-button').click();
        await expect(heading).toHaveCount(0);
        await page.locator('.fc-prev-button').click();
        await event.click();
        await expect(heading).toBeVisible();
        expect(saves).toHaveLength(0);
        await test.info().attach('scheduler-picker-layout.json', { body: JSON.stringify(layouts, null, 2), contentType: 'application/json' });
    });
    for (const width of [375, 1280]) {
        test(`通常終日ラベル・作成・SidePanel編集を維持する (${width}px)`, async ({ page, account, environment }) => {
            void account;
            test.setTimeout(120_000);
            await page.setViewportSize({ width, height: 1000 });
            const month = await page.evaluate(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; });
            const date = `${month}-15`;
            const movedDate = `${month}-16`;
            const timedTitle = '通常予定の長い日本語タイトル';
            const allDayTitle = '終日予定の長い日本語タイトル';
            for (const event of [
                { kind: 'DATED', startAt: `${date}T09:30:00`, endAt: `${date}T10:30:00`, startDate: null, endDate: null, title: timedTitle },
                { kind: 'ALL_DAY', startAt: null, endAt: null, startDate: date, endDate: `${month}-16`, title: allDayTitle },
            ]) {
                const registered = await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/register', { ...event, color: 'BLUE', memo: 'Scheduler文字確認' });
                expect(registered.ok).toBeTruthy();
            }
            const loaded = page.waitForResponse(response => response.url().includes('/api/scheduler/getEvents/') && response.ok());
            await page.goto('/scheduler');
            await loaded;
            const samples: Record<string, Awaited<ReturnType<typeof typographySnapshot>>> = {};
            for (const [name, title] of [['timed', timedTitle], ['allDay', allDayTitle]]) {
                const labels = page.locator('.fc-event').filter({ hasText: title }).first().locator('label.p-1');
                await expect(labels).toHaveCount(2);
                await expect(labels.nth(1)).toHaveText(title);
                const formatted = await page.evaluate(time => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), `${date}T${name === 'timed' ? '09:30' : '00:00'}:00`);
                await expect(labels.first()).toHaveText(formatted);
                for (const label of await labels.all()) await expect(label).toHaveCSS('padding', '4px');
                if (name === 'timed') for (const label of await labels.all()) await expect(label).toHaveCSS('color', 'rgb(0, 0, 255)');
                samples[`${name}CalendarLabels`] = await typographySnapshot(labels);
            }

            // FullCalendarは小さなpointer移動を伴うdown/upでdateClickを確定する。
            const day = (await page.locator(`.fc-daygrid-day[data-date="${month}-01"] .fc-daygrid-day-frame`).boundingBox())!;
            const x = day.x + day.width / 2;
            const y = day.y + day.height / 2;
            await page.mouse.move(x, y);
            for (const clickCount of [1, 2]) {
                await page.mouse.down({ clickCount });
                await page.mouse.move(x + clickCount, y);
                await page.mouse.up({ clickCount });
                await page.evaluate(() => new Promise<void>(resolve => setTimeout(resolve, 0)));
            }
            const modal = page.getByRole('dialog');
            const modalAllDay = modal.getByText('終日', { exact: true });
            await expect(modalAllDay).toHaveJSProperty('tagName', 'P');
            await expect(modalAllDay).toHaveCSS('font-size', '16px');
            samples.modalAllDay = await typographySnapshot(modalAllDay);
            const modalCheck = modal.getByRole('checkbox');
            await expect(modalCheck).toBeChecked();
            await modalCheck.uncheck();
            await expect(modal.getByRole('group', { name: 'Start Date & Time', exact: true })).toBeVisible();
            await modalCheck.check();
            await expect(modal.getByRole('group', { name: 'Start Date', exact: true })).toBeVisible();
            await modal.getByRole('textbox', { name: 'Title', exact: true }).fill('作成モーダルの予定');
            const registered = page.waitForResponse(response => response.url().endsWith('/api/scheduler/register') && response.request().method() === 'POST');
            await modal.getByRole('button', { name: 'Create', exact: true }).click();
            expect((await registered).ok()).toBeTruthy();
            await page.reload();
            await expect(page.locator('.fc-event').filter({ hasText: '作成モーダルの予定' }).first()).toBeVisible();

            await page.locator('.fc-event').filter({ hasText: allDayTitle }).first().click();
            const checkbox = page.getByRole('checkbox');
            await expect(checkbox).toBeChecked();
            const allDayLabel = page.getByText('終日', { exact: true });
            await expect(allDayLabel).toHaveJSProperty('tagName', 'P');
            await expect(allDayLabel).toHaveCSS('font-size', '16px');
            samples.sideAllDay = await typographySnapshot(allDayLabel);
            const colorLabel = page.locator('label').filter({ hasText: /^カラー$/ });
            await expect(colorLabel).toHaveCount(1);
            samples.colorLabel = await typographySnapshot(colorLabel);
            const timedEvent = page.locator('.fc-event:visible').filter({ hasText: timedTitle }).first();
            if (!await timedEvent.isVisible()) await page.locator(`.fc-daygrid-day[data-date="${date}"] .fc-daygrid-more-link`).click();
            await timedEvent.click();
            await expect(checkbox).not.toBeChecked();
            const heading = page.getByRole('heading', { name: timedTitle, level: 2, exact: true });
            await expect(heading).toBeVisible();
            samples.title = await typographySnapshot(heading);
            const localDate = await page.evaluate(date => new Date(`${date}T00:00:00`).toLocaleDateString(), date);
            samples.dates = await typographySnapshot(page.getByText(localDate, { exact: true }));
            samples.startTime = await typographySnapshot(page.locator('p').filter({ hasText: /^09:30$/ }));

            const updateURL = `${environment.apiBaseURL}/api/scheduler/update`;
            await heading.dblclick();
            const titleInput = page.locator('input[type="text"]');
            await expect(titleInput).toBeFocused();
            samples.titleInput = await typographySnapshot(titleInput);
            const titleSaved = page.waitForResponse(response => response.url() === updateURL && response.request().method() === 'PUT');
            await titleInput.fill('  通常予定編集後  ');
            await titleInput.press('Enter');
            const titleResponse = await titleSaved;
            expect(titleResponse.ok()).toBeTruthy();
            expect(titleResponse.request().postDataJSON()).toEqual(expect.objectContaining({ title: '通常予定編集後' }));
            await page.getByText(localDate, { exact: true }).first().dblclick();
            const dateInput = page.getByRole('group');
            await expect(dateInput.getByRole('spinbutton').first()).toBeFocused();
            if (width === 375) {
                const panel = page.getByRole('heading', { name: '通常予定編集後', level: 2, exact: true }).locator('..').locator('..').locator('..');
                const calendar = page.locator('.fc').locator('..').locator('..');
                const panelBox = (await panel.boundingBox())!;
                const calendarBox = (await calendar.boundingBox())!;
                expect(panelBox.y).toBeGreaterThanOrEqual(calendarBox.y + calendarBox.height - 1);
                expect(panelBox.width).toBeGreaterThanOrEqual(width - 4);
                expect(calendarBox.height).toBeGreaterThan(200);
                await expectDateLayout(dateInput, page.locator('p').filter({ hasText: /^09:30$/ }), panel);
                const dateBox = (await dateInput.boundingBox())!;
                const arrow = (await page.getByTestId('ArrowDownwardIcon').boundingBox())!;
                const check = (await checkbox.boundingBox())!;
                expect(check.y + check.height).toBeLessThanOrEqual(dateBox.y);
                expect(dateBox.y + dateBox.height).toBeLessThanOrEqual(arrow.y);
            }
            samples.dateInput = await typographySnapshot(dateInput);
            const dateRequests: string[] = [];
            const trackDateSave = (request: import('@playwright/test').Request) => {
                if (request.url() === updateURL && request.method() === 'PUT' && request.postDataJSON().startAt === `${movedDate}T09:30:00`) dateRequests.push(request.url());
            };
            page.on('request', trackDateSave);
            const dateSaved = page.waitForResponse(response => response.url() === updateURL && response.request().method() === 'PUT');
            const [year, monthValue, dayValue] = movedDate.split('-');
            for (const [name, value] of [['Month', monthValue], ['Day', dayValue], ['Year', year]]) {
                const section = dateInput.getByRole('spinbutton', { name, exact: true });
                await section.click();
                await section.pressSequentially(value);
            }
            const dateBox = (await dateInput.boundingBox())!;
            expect(dateBox.x).toBeGreaterThanOrEqual(0);
            expect(dateBox.x + dateBox.width).toBeLessThanOrEqual(width);
            await allDayLabel.click();
            const dateResponse = await dateSaved;
            expect(dateResponse.ok()).toBeTruthy();
            expect(dateResponse.request().postDataJSON()).toEqual(expect.objectContaining({ startAt: `${movedDate}T09:30:00` }));
            await page.locator('p').filter({ hasText: /^09:30$/ }).dblclick();
            const timeInput = page.locator('input[type="time"]');
            await expect(timeInput).toBeFocused();
            samples.timeInput = await typographySnapshot(timeInput);
            const timeSaved = page.waitForResponse(response => response.url() === updateURL && response.request().method() === 'PUT');
            await timeInput.fill('11:45');
            await timeInput.press('Escape');
            const timeResponse = await timeSaved;
            expect(timeResponse.ok()).toBeTruthy();
            expect(timeResponse.request().postDataJSON()).toEqual(expect.objectContaining({ startAt: `${movedDate}T11:45:00` }));
            expect(dateRequests).toHaveLength(1);
            page.off('request', trackDateSave);
            if (width === 375) {
                await page.getByRole('textbox', { name: 'メモ', exact: true }).scrollIntoViewIfNeeded();
                await page.getByRole('textbox', { name: 'メモ', exact: true }).click();
                await page.getByRole('button', { name: '削除', exact: true }).click({ trial: true });
            }
            for (const allDay of [true, false]) {
                const kindSaved = page.waitForResponse(response => response.url() === updateURL && response.request().method() === 'PUT');
                await checkbox.setChecked(allDay);
                const response = await kindSaved;
                expect(response.ok()).toBeTruthy();
                expect(response.request().postDataJSON()).toEqual(expect.objectContaining({ kind: allDay ? 'ALL_DAY' : 'DATED' }));
            }
            await page.reload();
            await page.locator('.fc-event').filter({ hasText: '通常予定編集後' }).first().click();
            await expect(page.getByRole('heading', { name: '通常予定編集後', level: 2, exact: true })).toBeVisible();
            await expect(page.getByRole('checkbox')).not.toBeChecked();
            const stored = await requestFromBrowser(page, environment.apiBaseURL, `/scheduler/getEvents/${month}-01/${month}-28`);
            expect(stored.ok).toBeTruthy();
            expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ title: '通常予定編集後', kind: 'DATED', startAt: `${movedDate}T00:00:00` })]));
            await test.info().attach('scheduler-typography.json', { body: JSON.stringify(samples, null, 2), contentType: 'application/json' });
        });
    }
});
