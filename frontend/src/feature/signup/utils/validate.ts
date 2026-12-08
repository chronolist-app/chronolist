
interface ValidationResult {
    ok: boolean;
    message?: string;
}

const LOGIN_ID_MIN_LENGTH = 5;
const LOGIN_ID_MAX_LENGTH = 25;
const RESERVED_LOGIN_ID_WORD = "admin";
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 64;

/** 登録用ログインIDの必須入力、文字数、文字種、予約語を検証する。 */
export const validateLoginId = (loginId: string): ValidationResult => {
    const trimmedLoginId = loginId.trim();

    if (trimmedLoginId.length === 0) {
        return { ok: false, message: "ログインIDを入力してください" };
    }
    if (trimmedLoginId.length < LOGIN_ID_MIN_LENGTH) {
        return { ok: false, message: `ログインIDは${LOGIN_ID_MIN_LENGTH}文字以上で入力してください` };
    }
    if (trimmedLoginId.length > LOGIN_ID_MAX_LENGTH) {
        return { ok: false, message: `ログインIDは${LOGIN_ID_MAX_LENGTH}文字以下で入力してください` };
    }
    if (/\s/.test(trimmedLoginId)) {
        return { ok: false, message: "ログインIDに空白は使用できません" };
    }
    if (/[^a-zA-Z0-9]/.test(trimmedLoginId)) {
        return { ok: false, message: "ログインIDは半角英数字のみで入力してください" };
    }
    if (trimmedLoginId.toLowerCase().includes(RESERVED_LOGIN_ID_WORD)) {
        return { ok: false, message: "ログインIDに予約語は使用できません" };
    }

    return { ok: true };
};

/** 前後の空白を含めた入力値で、登録用パスワードの文字数と文字種を検証する。 */
export const validatePassword = (password: string): ValidationResult => {
    if (password.length === 0) {
        return { ok: false, message: "パスワードを入力してください" };
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
        return { ok: false, message: `パスワードは${PASSWORD_MIN_LENGTH}文字以上で入力してください` };
    }
    if (password.length > PASSWORD_MAX_LENGTH) {
        return { ok: false, message: `パスワードは${PASSWORD_MAX_LENGTH}文字以下で入力してください` };
    }
    if (/[^ -~]/.test(password)) {
        return { ok: false, message: "パスワードは半角英数字・記号・スペースのみで入力してください" };
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        return { ok: false, message: "パスワードには半角英字と数字をそれぞれ1文字以上含めてください" };
    }

    return { ok: true };
};

/** 確認用パスワードの必須入力と、パスワードとの完全一致を検証する。 */
export const validatePasswordConfirmation = (password: string, confirmation: string): ValidationResult => {
    if (confirmation.length === 0) {
        return { ok: false, message: "パスワード（確認用）を入力してください" };
    }
    if (confirmation !== password) {
        return { ok: false, message: "パスワードが一致しません" };
    }

    return { ok: true };
};
