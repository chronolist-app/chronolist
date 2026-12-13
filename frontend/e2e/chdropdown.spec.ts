import { selectDropdownOption } from './dropdown';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, requestFromBrowser } from './fixtures';
import { captureCheckpoint, createEvidenceRecord, evidenceIdentity, requireCheckpointSuccess, runEvidenceRecord, type EvidencePlan } from './evidence';
import { imageReference } from './evidence-files';
import { captureEvidenceImage } from './evidence-images';
import { resultPath } from './environment';

const DROPDOWN_LABELS: Record<string, string> = { NONE: 'なし', DATED: '日付', DATETIME: '日付＋時間', HIGH: '高', MIDDLE: '中', LOW: '低' };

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
        const select = page.locator('.task-detail-display-priority [role="combobox"]');
        const label = page.locator('.task-detail-display-priority > label');
        const row = (title: string) => page.locator('.todolabel').filter({ hasText: title });
        await expect(select).toBeDisabled();
        await expect(select).toHaveText('\u200b');
        for (const [taskTitle, priority] of [[title, 'HIGH'], ['優先度同期確認B', 'MIDDLE'], [title, 'HIGH']]) {
            await row(taskTitle).locator('.todolabel-title').click();
            await expect(select).toHaveText(DROPDOWN_LABELS[priority] ?? priority);
        }
        expect(updates).toHaveLength(0);
        await label.click();
        await expect(select).toBeFocused();
        const saved = page.waitForResponse(response => response.url() === `${environment.apiBaseURL}/api/todolist/update` && response.request().method() === 'PUT');
        await selectDropdownOption(select, '低');
        expect((await saved).ok()).toBeTruthy();
        expect(updates).toHaveLength(1);
        expect(updates[0]).toEqual(expect.objectContaining({ id: task.id, priority: 'LOW' }));
        await expect(select).toHaveText('低');
        await expect(row(title).locator('.todolabel-priority')).toHaveText('低');
        await page.reload();
        await row(title).locator('.todolabel-title').click();
        const verify = async () => {
            await expect(select).toHaveText('低');
            await expect(row(title).locator('.todolabel-priority')).toHaveText('低');
            await expect(page.getByRole('combobox', { name: '優先度', exact: false })).toHaveText('低');
            expect(await select.evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
            const bounds = await page.locator('.task-detail-display-priority').evaluate(element => {
                const label = element.querySelector('label')!.getBoundingClientRect();
                const select = element.querySelector('[role="combobox"]')!.getBoundingClientRect();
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
