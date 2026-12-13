/** 全画面で共用する色IDと描画用の6桁HTMLカラーコード。定義順を選択肢の表示順とする。 */
export const COLOR_PALETTE = {
    GRAY: "#808080",
    RED: "#FF0000",
    ORANGE: "#FFA500",
    YELLOW: "#FFFF00",
    GREEN: "#008000",
    BLUE: "#0000FF",
    INDIGO: "#4B0082",
    VIOLET: "#EE82EE",
    PURPLE: "#800080",
    PINK: "#FFC0CB",
} as const;

/** FE内部とAPI送信で使用する共通パレットの色ID。 */
export type ColorId = keyof typeof COLOR_PALETTE;

/** 新規入力および非対応の旧値に使用する既定の色ID。 */
export const DEFAULT_COLOR_ID: ColorId = "GRAY";

/**
 * 取得した色ID・旧色名・3桁または6桁HEXを共通の色IDへ変換する。
 * 前後の空白と大小文字を無視し、greyはGRAYとして扱う。
 * 黒を含む非対応値・空文字・不正HEXは既定色へ置き換える。
 * @param color APIから取得した色の文字列
 * @returns 共通パレットの色ID
 */
export const toColorId = (color: string): ColorId => {
    let normalizedColor = color.trim().toUpperCase();
    if (normalizedColor === "GREY") return "GRAY";
    if (/^#[0-9A-F]{3}$/.test(normalizedColor)) {
        normalizedColor = `#${[...normalizedColor.slice(1)].map(digit => digit + digit).join("")}`;
    }
    for (const colorId of Object.keys(COLOR_PALETTE) as ColorId[]) {
        if (normalizedColor === colorId || normalizedColor === COLOR_PALETTE[colorId]) {
            return colorId;
        }
    }
    return DEFAULT_COLOR_ID;
};

/**
 * 正規化済みの色IDから描画用の6桁HTMLカラーコードを返す。
 * 旧値の正規化は取得側でtoColorIdを使用して行う。
 * @param colorId 共通パレットの色ID
 * @returns 色IDに対応する6桁HEX
 */
export const toHtmlColor = (colorId: ColorId): string => COLOR_PALETTE[colorId];
