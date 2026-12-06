import { test, expect } from './fixtures';

test('実アプリの重大エラーは既存通知より前面で通常操作を遮る', async ({ page }) => {
    await page.goto('/test/error-dialog');
    await page.getByRole('button', { name: '既存通知と重ねる', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toHaveCount(1);
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('重大エラーの確認');
    await expect(dialog).toContainText('復旧するまで通常操作を中断します。');
    const apiNotice = page.getByText('API通知の重なり確認', { exact: true });
    const snackbar = page.getByText('Snackbarの重なり確認', { exact: true });
    await expect(apiNotice).toBeVisible();
    await expect(snackbar).toBeVisible();
    const modal = page.locator('.MuiDialog-root');
    await expect(modal.locator('.MuiBackdrop-root')).toBeVisible();
    expect(await modal.evaluate(element => Number(getComputedStyle(element).zIndex))).toBeGreaterThan(2000);
    // 通知上の座標で実際にクリックし、Backdropが通知の操作を遮ることを確かめる。
    for (const button of [page.getByRole('button', { name: '通知を閉じる', includeHidden: true }), page.getByRole('button', { name: '背面の通知操作', includeHidden: true })]) {
        const box = await button.boundingBox();
        expect(box).not.toBeNull();
        const point = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
        // MUIのDialog containerもBackdrop上を覆うため、最前面要素が同じModal内かで判定する。
        expect(await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('.MuiDialog-root')), point)).toBe(true);
        await page.mouse.click(point.x, point.y);
    }
    // 本文の座標でも、背面の通知よりDialogが前面にある。
    expect(await dialog.evaluate(element => {
        const box = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })).toBe(true);
    await expect(apiNotice).toBeVisible();
    await expect(page.getByTestId('notice-action-count')).toHaveText('通知操作回数: 0');
    await expect(dialog).toHaveCount(1);
});
