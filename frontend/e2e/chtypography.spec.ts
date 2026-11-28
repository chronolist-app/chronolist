import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

/** 実画面のダイアログから、色と幅を指定して検証用ブロックを作成する。 */
async function createTypographyBlock(page: Page, title: string, template: boolean, long: boolean) {
    await page.getByRole('button', { name: template ? 'テンプレートタイムブロックを追加' : 'タイムブロックを追加', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(template ? 'タイトル' : 'ブロック名', { exact: true }).fill(title);
    await dialog.getByLabel(template ? '色' : 'カラー', { exact: true }).fill('#345678');
    if (long) {
        const field = dialog.getByLabel('幅', { exact: true });
        await field.click();
        await field.press('Control+A');
        await field.pressSequentially('480');
        await expect(field).toHaveValue('480');
    }
    const saved = page.waitForResponse(response => response.url().endsWith(`/api/timeblocking/${template ? 'templateBlock' : 'timeBlock'}/register`));
    await dialog.getByRole('button', { name: '作成', exact: true }).click();
    expect((await saved).ok()).toBeTruthy();
    await expect(dialog).toHaveCount(0);
    const heading = page.getByLabel(template ? 'テンプレートブロック' : 'HOLDブロック', { exact: true }).getByRole('heading', { name: title, level: 6, exact: true });
    await expectBlockTypography(heading);
    return heading;
}

/** 旧Typography h6の文字サイズ・行高・ウェイトと親からの白文字継承を維持する。 */
async function expectBlockTypography(heading: Locator) {
    await expect(heading).toHaveCSS('font-size', '20px');
    await expect(heading).toHaveCSS('line-height', '32px');
    await expect(heading).toHaveCSS('font-weight', '500');
    await expect(heading).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(heading.locator('..')).toHaveCSS('color', 'rgb(255, 255, 255)');
}

/** ダブルクリックが共有ビューの親へ伝わり、対応する詳細を選択できる。 */
async function selectTypographyBlock(page: Page, heading: Locator, title: string) {
    await heading.dblclick({ position: { x: 5, y: 5 } });
    const modal = page.locator('.MuiModal-root');
    await expect(modal.getByText(title, { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
}

for (const width of [375, 1280]) {
    test(`実画面のHOLD・テンプレート・ドラッグ・配置タイトル (${width}px)`, async ({ page, account }) => {
        // 専用ユーザー準備に加え、4回の作成・詳細選択・配置・再読込を同じシナリオで確認する。
        test.setTimeout(120_000);
        void account;
        await page.setViewportSize({ width, height: 1000 });
        const loaded = page.waitForResponse(response => response.url().includes('/api/timeblocking/timeTable/getByDate/') && response.ok());
        await page.goto('/timeblocking?date=2026-01-15');
        await loaded;
        const shortTitle = '通常ブロック';
        const templateTitle = 'テンプレート';
        const longTitle = '長い日本語のタイトルを折り返して表示する';
        const short = await createTypographyBlock(page, shortTitle, false, false);
        const long = await createTypographyBlock(page, longTitle, false, true);
        const template = await createTypographyBlock(page, templateTitle, true, false);
        const longTemplate = await createTypographyBlock(page, `${longTitle}雛形`, true, true);
        for (const [heading, title] of [[short, shortTitle], [long, longTitle], [template, templateTitle], [longTemplate, `${longTitle}雛形`]] as const) {
            await expectBlockTypography(heading);
            await selectTypographyBlock(page, heading, title);
        }
        for (const heading of [long, longTemplate]) {
            expect(await heading.evaluate(element => element.scrollWidth <= element.clientWidth && element.clientHeight >= 32)).toBeTruthy();
        }
        await short.scrollIntoViewIfNeeded();
        const box = (await short.boundingBox())!;
        await page.mouse.move(box.x + 5, box.y + 5);
        await page.mouse.down();
        await page.mouse.move(box.x + 25, box.y + 25, { steps: 5 });
        const copies = page.getByRole('heading', { name: shortTitle, level: 6, exact: true });
        await expect(copies).toHaveCount(2);
        await expectBlockTypography(copies.last());
        await expect(short.locator('..')).toHaveCSS('opacity', '0.5');
        const tableHeading = (await page.getByRole('heading', { name: 'タイムブロック', exact: true }).boundingBox())!;
        await page.mouse.move(tableHeading.x + tableHeading.width / 2, tableHeading.y + 180, { steps: 15 });
        await expect(copies).toHaveCount(3);
        // 元ブロック・配置プレビュー・DragOverlayの各親の不透明度で表示状態を区別する。
        expect(await copies.evaluateAll(elements => elements.map(element => getComputedStyle(element.parentElement!).opacity))).toEqual(expect.arrayContaining(['0.5', '0.6', '0']));
        for (const heading of await copies.all()) await expectBlockTypography(heading);
        const saved = page.waitForResponse(response => response.url().endsWith('/api/timeblocking/timeBlock/update'));
        await page.mouse.up();
        expect((await saved).ok()).toBeTruthy();
        await expect(page.getByLabel('HOLDブロック', { exact: true }).getByRole('heading', { name: shortTitle, exact: true })).toHaveCount(0);
        await expect(copies).toHaveCount(1);
        await expectBlockTypography(copies);
        await expect(copies.locator('..')).toHaveCSS('position', 'absolute');
        await selectTypographyBlock(page, copies, shortTitle);
        await page.reload();
        await expectBlockTypography(copies);
        await expect(copies.locator('..')).toHaveCSS('position', 'absolute');
        await expect(page.getByLabel('テンプレートブロック', { exact: true }).getByRole('heading', { name: templateTitle, level: 6, exact: true })).toBeVisible();
    });

    test(`状態一覧の文字用途・要素・テーマ・折返し (${width}px)`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1000 });
        const response = await page.goto('/e2e/chtypography.html');
        expect(response?.ok()).toBeTruthy();
        const variants = { pageTitle: ['H1', '34px', '400'], sectionTitle: ['H2', '24px', '400'], title: ['H3', '20px', '500'], body: ['P', '16px', '400'], bodySmall: ['P', '14px', '400'], caption: ['SPAN', '12px', '400'] };
        for (const mode of ['light', 'dark']) {
            const section = page.getByTestId(mode);
            for (const [variant, [tag, size, weight]] of Object.entries(variants)) {
                const text = section.getByTestId(variant);
                const changed = section.getByTestId(`${variant}-as`);
                await expect(text).toHaveJSProperty('tagName', tag);
                await expect(changed).toHaveJSProperty('tagName', 'DIV');
                for (const element of [text, changed]) {
                    await expect(element).toHaveCSS('font-size', size);
                    await expect(element).toHaveCSS('font-weight', weight);
                    await expect(element).toHaveCSS('color', 'rgb(12, 100, 180)');
                }
                const styles = await text.evaluate(element => { const css = getComputedStyle(element); return [css.fontSize, css.lineHeight, css.fontWeight, css.fontFamily]; });
                expect(await changed.evaluate(element => { const css = getComputedStyle(element); return [css.fontSize, css.lineHeight, css.fontWeight, css.fontFamily]; })).toEqual(styles);
                if (variant === 'title') expect(await section.getByTestId('mui-title').evaluate(element => { const css = getComputedStyle(element); return [css.fontSize, css.lineHeight, css.fontWeight, css.fontFamily]; })).toEqual(styles);
            }
            const colors = mode === 'light'
                ? { inherit: 'rgb(12, 100, 180)', text: 'rgba(0, 0, 0, 0.87)', muted: 'rgba(0, 0, 0, 0.6)', danger: 'rgb(211, 47, 47)' }
                : { inherit: 'rgb(12, 100, 180)', text: 'rgb(255, 255, 255)', muted: 'rgba(255, 255, 255, 0.7)', danger: 'rgb(244, 67, 54)' };
            for (const [color, expected] of Object.entries(colors)) await expect(section.getByTestId(`color-${color}`)).toHaveCSS('color', expected);
            for (const [weight, expected] of Object.entries({ regular: '400', medium: '500', bold: '700' })) await expect(section.getByTestId(`weight-${weight}`)).toHaveCSS('font-weight', expected);
            await expect(section.getByRole('heading', { name: '明示見出し', level: 6 })).toBeVisible();
            await expect(section.locator('dl > dt')).toHaveText('用語');
            await expect(section.locator('dl > dd')).toHaveText('説明');
            for (const id of ['long-ja', 'long-en']) {
                expect(await section.getByTestId(id).evaluate(element => {
                    const css = getComputedStyle(element);
                    return element.scrollWidth <= element.clientWidth && element.clientHeight > parseFloat(css.lineHeight) * 2;
                })).toBeTruthy();
            }
        }
        await expect(page.getByTestId('custom-title')).toHaveCSS('font-size', '28px');
        await expect(page.getByTestId('custom-title')).toHaveCSS('font-weight', '600');
        await expect(page.getByTestId('responsive-title')).toHaveCSS('font-size', width === 375 ? '18px' : '24px');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        expect(await page.evaluate(async () => {
            document.getElementById('root')!.remove();
            const url = '/e2e/CHTypographyStates.tsx?import-only';
            const module = await import(url);
            return typeof module.TypographyStates === 'function' && document.querySelector('main') === null;
        })).toBeTruthy();
    });
}
