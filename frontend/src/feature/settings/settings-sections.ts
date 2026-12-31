import AppInfo from "./components/AppInfo";
import type { SettingsSection } from "./types";

/** 設定トップに公開する項目。名前・方式・遷移先で追加できる。 */
export const SETTINGS_SECTIONS: SettingsSection[] = [
    { label: "アプリ情報", type: "drawer", destination: AppInfo },
];
