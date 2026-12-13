import type { Locator } from '@playwright/test';

/** 表示名から共通Dropdownの候補を選択する。 */
export async function selectDropdownOption(combobox: Locator, optionName: string): Promise<void> {
    await combobox.click();
    await combobox.page().getByRole('option', { name: optionName, exact: true }).click();
}
