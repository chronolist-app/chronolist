import type { ComponentType } from "react";

/** 設定行の名前、遷移方式と遷移先を定義する。 */
export type SettingsSection = { label: string } & (
    | { type: "same-tab" | "new-tab"; destination: string }
    | { type: "drawer"; destination: ComponentType }
);
