import type { Locator } from '@playwright/test';
import { test, expect, requestFromBrowser } from './fixtures';

/** 移行前後の実DOM・文字書式・配置をテスト成果物へ残す。 */
async function typographySnapshot(locator: Locator) {
    return locator.evaluateAll(elements => elements.map(element => {
        const css = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const parent = element.parentElement!.getBoundingClientRect();
        return {
            text: element.textContent, tag: element.tagName,
            font: [css.fontFamily, css.fontSize, css.fontWeight, css.lineHeight, css.letterSpacing],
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
