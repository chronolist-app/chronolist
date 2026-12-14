import { test, expect, requestFromBrowser } from './fixtures';

test.use({ locale: 'en-US' });

test('月表示の予定種別・期間境界・省略・元予定の色変更を維持する', async ({ page, account, environment }) => {
    void account;
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 1100 });
    const longTitle = '長いタイトルの省略確認'.repeat(5);
    for (const event of [
        { title: longTitle, kind: 'DATED', startAt: '2026-01-13T09:30:00', endAt: '2026-01-13T10:30:00', color: 'INDIGO' },
        { title: '終日の比較', kind: 'ALL_DAY', startDate: '2026-01-13', endDate: '2026-01-14', color: 'PINK' },
        { title: '黄色の終日', kind: 'ALL_DAY', startDate: '2026-01-14', endDate: '2026-01-15', color: 'YELLOW' },
        { title: '藍色の終日', kind: 'ALL_DAY', startDate: '2026-01-15', endDate: '2026-01-16', color: 'INDIGO' },
        { title: '週またぎ', kind: 'DATED', startAt: '2026-01-16T11:45:00', endAt: '2026-01-20T12:00:00', color: 'INDIGO' },
        { title: '零時終了', kind: 'DATED', startAt: '2026-01-23T18:00:00', endAt: '2026-01-24T00:00:00', color: 'PINK' },
        { title: '月境界', kind: 'DATED', startAt: '2025-12-20T08:15:00', endAt: '2026-02-15T10:00:00', color: 'YELLOW' },
    ]) {
        expect((await requestFromBrowser(page, environment.apiBaseURL, '/scheduler/register', {
            startAt: null, endAt: null, startDate: null, endDate: null, memo: null, ...event,
        })).ok).toBeTruthy();
    }
    await page.goto('/scheduler');
    const firstDay = page.locator('.fc-daygrid-day:not(.fc-day-other)').first();
    await expect(firstDay).toBeVisible();
    const showFixedMonth = async () => {
        // 実画面の月移動を使い、実行日の月に依存しない。
        for (let step = 0; step < 120; step++) {
            const date = (await firstDay.getAttribute('data-date'))!;
            if (date.slice(0, 7) === '2026-01') break;
            await page.locator(date > '2026-01-31' ? '.fc-prev-button' : '.fc-next-button').click();
            await expect(firstDay).not.toHaveAttribute('data-date', date);
        }
        await expect(firstDay).toHaveAttribute('data-date', '2026-01-01');
    };
    await showFixedMonth();
    const event = (title: string) => page.locator('.fc-event').filter({ hasText: title });
    const timed = event(longTitle);
    const allDay = event('終日の比較');
    await expect(timed).toHaveText(`09:30${longTitle}`);
    await expect(timed).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(timed).toHaveCSS('border-top-color', 'rgb(75, 0, 130)');
    await expect(timed.locator('.fc-event-main')).toHaveCSS('color', 'rgb(75, 0, 130)');
    await expect(allDay).toHaveText('終日の比較');
    await expect(allDay).toHaveCSS('background-color', 'rgba(255, 192, 203, 0.15)');
    await expect(allDay).toHaveCSS('border-top-color', 'rgb(255, 192, 203)');
    await expect(event('黄色の終日')).toHaveCSS('background-color', 'rgba(255, 255, 0, 0.15)');
    await expect(event('藍色の終日')).toHaveCSS('background-color', 'rgba(75, 0, 130, 0.15)');
    await expect(allDay.locator('span')).toHaveCSS('color', 'rgba(0, 0, 0, 0.87)');
    const title = timed.locator('span').last();
    await expect(title).toHaveCSS('text-overflow', 'ellipsis');
    await expect(title).toHaveCSS('white-space', 'nowrap');
    expect(await title.evaluate(element => element.scrollWidth > element.clientWidth)).toBeTruthy();
    expect(await timed.evaluate(element => {
        const spans = element.querySelectorAll('span');
        const time = spans[0].getBoundingClientRect();
        const title = spans[1].getBoundingClientRect();
        return time.width > 30 && Math.abs(time.top - title.top) < 1 && title.right <= element.getBoundingClientRect().right;
    })).toBeTruthy();
    expect((await timed.boundingBox())!.height).toBe((await allDay.boundingBox())!.height);
    const split = event('週またぎ');
    await expect(split).toHaveCount(2);
    for (const segment of await split.all()) await expect(segment).toHaveText('11:45週またぎ');
    await expect(event('零時終了')).toHaveCount(1);
    expect(await event('零時終了').evaluate(element => element.getBoundingClientRect().right <= document.querySelector('[data-date="2026-01-24"]')!.getBoundingClientRect().left + 1)).toBeTruthy();
    await expect(event('月境界')).toHaveCount(6);
    for (const segment of await event('月境界').all()) await expect(segment).toHaveText('08:15月境界');
    await split.last().click();
    const color = page.getByRole('combobox', { name: 'カラー', exact: false });
    await expect(color).toHaveText('INDIGO');
    await color.click();
    const saved = page.waitForResponse(response => response.url().endsWith('/api/scheduler/update') && response.request().method() === 'PUT');
    await page.getByRole('option', { name: 'PINK', exact: true }).click();
    expect((await saved).ok()).toBeTruthy();
    for (const segment of await split.all()) await expect(segment).toHaveCSS('border-top-color', 'rgb(255, 192, 203)');
    await page.reload();
    await showFixedMonth();
    await expect(event('週またぎ').first()).toHaveCSS('border-top-color', 'rgb(255, 192, 203)');
});
