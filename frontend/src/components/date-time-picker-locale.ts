/** 共通日時入力で扱う内部ロケール。 */
export type DateTimePickerLocale = 'ja' | 'en';

/** 日時入力と表示のロケール取得元。将来の設定参照はこの内部へ集約する。 */
export function useDateTimePickerLocale(): DateTimePickerLocale {
    return 'ja';
}
