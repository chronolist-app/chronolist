import { test, expect } from './fixtures';

for (const width of [375, 1280]) {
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
