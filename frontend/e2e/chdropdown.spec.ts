import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, requestFromBrowser } from './fixtures';
import { captureCheckpoint, createEvidenceRecord, evidenceIdentity, requireCheckpointSuccess, runEvidenceRecord, type EvidencePlan } from './evidence';
import { imageReference } from './evidence-files';
import { captureEvidenceImage } from './evidence-images';
import { resultPath } from './environment';

for (const width of [375, 1280]) {
    test(`CHDropdown優先度の同期・保存を確認する (${width}px)`, async ({ page, account, environment }) => {
        test.setTimeout(120_000);
        void account;
        await page.setViewportSize({ width, height: 1000 });
        const title = '優先度保存確認A';
        for (const [taskTitle, priority] of [[title, 'HIGH'], ['優先度同期確認B', 'MIDDLE']]) {
            expect((await requestFromBrowser(page, environment.apiBaseURL, '/todolist/register', {
                title: taskTitle, priority, dueKind: 'NONE', dueDate: null, dueTime: null, isCompleted: false, memo: null,
            })).ok).toBeTruthy();
        }
        const tasks = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
        const task = (tasks.body as { id: number; title: string }[]).find(task => task.title === title)!;
        const updates: { id: number; priority: string }[] = [];
        page.on('request', request => {
            if (request.url() === `${environment.apiBaseURL}/api/todolist/update` && request.method() === 'PUT') updates.push(request.postDataJSON());
        });
        await page.goto('/todolist');
        const select = page.locator('.task-detail-display-priority select');
        const label = page.locator('.task-detail-display-priority > label');
        const row = (title: string) => page.locator('.todolabel').filter({ hasText: title });
        await expect(select).toBeDisabled();
        await expect(select).toHaveValue('');
        for (const [taskTitle, priority] of [[title, 'HIGH'], ['優先度同期確認B', 'MIDDLE'], [title, 'HIGH']]) {
            await row(taskTitle).locator('.todolabel-title').click();
            await expect(select).toHaveValue(priority);
        }
        expect(updates).toHaveLength(0);
        await label.click();
        await expect(select).toBeFocused();
        expect(await label.evaluate(element => (element as HTMLLabelElement).control === document.querySelector('.task-detail-display-priority select'))).toBeTruthy();
        const saved = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/todolist/update` && response.request().method() === 'PUT');
        await select.press('End');
        await select.press('Enter');
        expect((await saved).ok()).toBeTruthy();
        expect(updates).toHaveLength(1);
        expect(updates[0]).toEqual(expect.objectContaining({ id: task.id, priority: 'LOW' }));
        await expect(select).toHaveValue('LOW');
        await expect(row(title).locator('.todolabel-priority')).toHaveText('低');
        await page.reload();
        await row(title).locator('.todolabel-title').click();
        const verify = async () => {
            await expect(select).toHaveValue('LOW');
            await expect(row(title).locator('.todolabel-priority')).toHaveText('低');
            await expect(page.getByRole('combobox', { name: '優先度', exact: true })).toHaveValue('LOW');
            expect(await select.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
            const bounds = await page.locator('.task-detail-display-priority').evaluate(element => {
                const label = element.querySelector('label')!.getBoundingClientRect();
                const select = element.querySelector('select')!.getBoundingClientRect();
                return { labelRight: label.right, selectLeft: select.left, selectRight: select.right, parentRight: element.getBoundingClientRect().right };
            });
            expect(bounds.labelRight).toBeLessThanOrEqual(bounds.selectLeft);
            expect(bounds.selectRight).toBeLessThanOrEqual(bounds.parentRight + 1);
            const stored = await requestFromBrowser(page, environment.apiBaseURL, '/todolist/getAll');
            expect(stored.ok).toBeTruthy();
            expect(stored.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: task.id, priority: 'LOW' })]));
        };
        if (width !== 1280 || !process.env.CHRON207_CAPTURE) { await verify(); return; }
        const plan: EvidencePlan = { purpose: 'CHRON-207 優先度導入後の保存結果', scenario: 'todo', title,
            checkpoints: [{ id: 'CHRON-207-priority-saved', requirement: 'CHRON-207 完了条件7', expected: '保存・再読込後に一覧の低と詳細のLOWが一致し優先度ラベルが接続される' }] };
        const root = fileURLToPath(new URL('../../', import.meta.url));
        const directory = resolve(root, 'frontend', resultPath(environment.baseURL, process.env), 'evidence');
        mkdirSync(directory, { recursive: true });
        const recordPath = resolve(directory, 'evidence.json');
        const resultsRoot = resolve(root, 'frontend/e2e-results');
        const record = { ...createEvidenceRecord(plan), worktree: root,
            environment: { browser: 'chromium', node: process.version, database: '専用Compose chronolist-chron207-t1 / dev H2', viewport: { width, height: 1000 } } };
        await runEvidenceRecord(record, plan, value => writeFileSync(recordPath, JSON.stringify(value, null, 2)), async () => {
            record.identity = await evidenceIdentity(root, environment.baseURL, environment.apiBaseURL, plan);
            record.stage = 'operation';
            let reference = { path: '', sha256: '' };
            const result = await captureCheckpoint(plan.checkpoints[0], async () => {
                const path = resolve(directory, 'priority-saved.png');
                await captureEvidenceImage(page, path);
                reference = imageReference(path, recordPath, resultsRoot);
                return reference.path;
            }, verify);
            result.sha256 = reference.sha256;
            record.checkpoints.push(result);
            requireCheckpointSuccess(result);
        });
    });
}

for (const width of [375, 1280]) {
    test(`CHDropdown状態一覧の表示・同期・操作を確認する (${width}px)`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1000 });
        const response = await page.goto('/e2e/chdropdown.html');
        expect(response!.ok()).toBeTruthy();
        const normal = page.getByRole('combobox', { name: '通常', exact: true });
        const calls = page.getByLabel('通知回数');
        await expect(normal).toHaveValue('HIGH');
        await page.getByRole('button', { name: '外部からLOW' }).click();
        await expect(normal).toHaveValue('LOW');
        await expect(calls).toHaveText('0');
        await page.getByRole('button', { name: '選択肢を切替' }).click();
        await expect(normal).toHaveValue('');
        await expect(calls).toHaveText('0');
        await page.getByRole('button', { name: '選択肢を切替' }).click();
        await expect(normal).toHaveValue('LOW');
        await normal.selectOption('HIGH');
        await expect(calls).toHaveText('1');
        await expect(page.getByLabel('通知値')).toHaveText('HIGH');
        const id = await normal.getAttribute('id');
        await page.locator(`label[for="${id}"]`).click();
        await expect(normal).toBeFocused();
        await normal.press('ArrowDown');
        await normal.press('Enter');
        await expect(normal).toHaveValue('MIDDLE');
        await expect(calls).toHaveText('2');
        await expect(page.getByLabel('通知値')).toHaveText('MIDDLE');
        await normal.press('Tab');
        await expect(page.getByRole('button', { name: '外部からLOW' })).toBeFocused();
        const disabled = page.getByRole('combobox', { name: '無効', exact: true });
        await expect(disabled).toBeDisabled();
        await disabled.evaluate(element => element.dispatchEvent(new Event('change', { bubbles: true })));
        await expect(calls).toHaveText('2');
        await expect(disabled).toHaveValue('HIGH');
        const required = page.getByRole('combobox', { name: '必須', exact: false });
        await expect(required).toHaveJSProperty('required', true);
        expect(await required.evaluate((element: HTMLSelectElement) => element.validity.valueMissing)).toBeTruthy();
        await required.selectOption('LOW');
        expect(await required.evaluate((element: HTMLSelectElement) => element.checkValidity())).toBeTruthy();
        await required.focus();
        await required.press('Tab');
        await expect(page.getByRole('combobox', { name: '長いラベルとエラー表示の確認' })).toBeFocused();
        const small = await page.getByRole('combobox', { name: '小サイズ' }).boundingBox();
        const medium = await page.getByRole('combobox', { name: '標準サイズ' }).boundingBox();
        expect(small!.height).toBeLessThan(medium!.height);
        for (const label of ['空の選択肢', '不一致値']) await expect(page.getByRole('combobox', { name: label })).toHaveValue('');
        const error = page.getByRole('combobox', { name: '長いラベルとエラー表示の確認' });
        await expect(error).toHaveAttribute('aria-invalid', 'true');
        const descriptionId = await error.getAttribute('aria-describedby');
        const helper = page.locator(`[id="${descriptionId}"]`);
        await expect(helper).toBeVisible();
        expect(await helper.evaluate(element => element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth)).toBeTruthy();
        const firstId = await page.getByRole('combobox', { name: '生成ID一つ目' }).getAttribute('id');
        const secondId = await page.getByRole('combobox', { name: '生成ID二つ目' }).getAttribute('id');
        expect(firstId).toBeTruthy();
        expect(firstId).not.toBe(secondId);
        for (const field of await page.getByRole('combobox').all()) {
            const box = await field.boundingBox();
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        expect(await page.evaluate(async () => {
            document.getElementById('root')!.remove();
            const moduleUrl = '/e2e/CHDropdownStates.tsx?import-only';
            const module = await import(moduleUrl);
            return typeof module.DropdownStates === 'function' && document.querySelector('main, select') === null;
        })).toBeTruthy();
    });
}
