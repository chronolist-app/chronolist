import CHButton from "@/components/CHButton";
import CHTextField from "@/components/CHTextField";
import { customizedFetch } from "@/utils/fetch";
import { CsrfTokenUnavailableError } from "@/utils/csrfTokenManager";
import { Box, Divider, IconButton, Stack } from "@mui/material";
import axios from "axios";
import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";
import { useSnackbar } from "notistack";


const LOGIN_ID_REQUIRED_MESSAGE = "ログインIDは必須です";
const PASSWORD_REQUIRED_MESSAGE = "パスワードは必須です";

/** ログインIDの文字数と文字種を検証する。 */
const validateLoginId = (loginId: string): string | undefined => {
    if (loginId === "") return LOGIN_ID_REQUIRED_MESSAGE;
    if (loginId.length < 5 || loginId.length > 25) {
        return "ログインIDは5文字以上25文字以下で入力してください";
    }
    if (!/^[a-z0-9]+$/.test(loginId)) {
        return "ログインIDは半角英数字で入力してください";
    }
};

/** 空白を含めた入力値を変更せず、パスワードの形式を検証する。 */
const validatePassword = (password: string): string | undefined => {
    if (password === "") return PASSWORD_REQUIRED_MESSAGE;
    if (password.length < 8 || password.length > 64) {
        return "パスワードは8文字以上64文字以下で入力してください";
    }
    if (!/^[\x20-\x7E]+$/.test(password)) {
        return "パスワードは半角英数字・記号で入力してください";
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
        return "パスワードには英字と数字をそれぞれ1文字以上含めてください";
    }
};

/** ログイン情報の入力と認証操作を表示する。 */
const LoginPage = () => {

    const nav = useNavigate();
    const { enqueueSnackbar } = useSnackbar();

    const handleLogin = async () => {
        const loginId = formParams.loginId.trim().toLowerCase();
        const password = formParams.password;
        const helperTexts = {
            loginId: validateLoginId(loginId),
            password: validatePassword(password),
        };
        setFormParams((fp) => ({ ...fp, helperTexts }));
        if (helperTexts.loginId || helperTexts.password) {
            return;
        }

        console.log("---ログイン処理を開始----------------------------------------")
        let errMessage: string | undefined;
        try {
            await customizedFetch({
                url: "/login",
                method: "POST",
                data: {
                    loginId,
                    password,
                },
            });

            // ログイン成功時処理
            console.log("ログイン成功");
            nav("/")

        } catch (err) {
            // CSRF関連のエラーは共通APIクライアントで通知済み。
            if (err instanceof CsrfTokenUnavailableError) return;
            if (axios.isAxiosError(err)) {
                const status = err.response?.status;
                if (status === 403 && err.response?.data?.code === "CSRF_TOKEN_INVALID") return;

                // 入力値によるエラー
                if (status === 401) {
                    errMessage = "ログインIDまたはパスワードが不正です";
                } else if (!err.response) {
                    errMessage = "通信に失敗しました。通信状況を確認して、もう一度お試しください";
                } else if (status !== undefined && status >= 500) {
                    errMessage = "サーバーでエラーが発生しました。時間をおいて、もう一度お試しください";
                } else {
                    errMessage = "ログインに失敗しました。もう一度お試しください";
                }
            } else {
                errMessage = "不明なエラーが生じました";
                console.log(errMessage);
            }
        }
        if (errMessage) {
            enqueueSnackbar(errMessage, { variant: "error" })
        };
        console.log("---ログイン処理を終了----------------------------------------")
    }

    interface FormParams {
        loginId: string;
        password: string;
        helperTexts: {
            loginId?: string,
            password?: string,
        }
    };

    const [formParams, setFormParams] = useState<FormParams>({
        loginId: "",
        password: "",
        helperTexts: {},
    });

    const handleChangeLoginId = useCallback<React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>>(
        (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const processedText = e.target.value;
            setFormParams((fp) => {
                return {
                    ...fp,
                    loginId: processedText,
                    helperTexts: {
                        ...fp.helperTexts,
                        loginId: undefined,
                    },
                };
            });
        },
        [setFormParams]
    );

    const handleChangePassword = useCallback<React.ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>>(
        (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const password = e.target.value;
            setFormParams((fp) => {
                return {
                    ...fp,
                    password,
                    helperTexts: {
                        ...fp.helperTexts,
                        password: undefined,
                    },
                };
            })
        },
        [setFormParams]
    );

    return (
        <Stack direction={"column"} textAlign={"center"} alignItems={"stretch"} justifyContent={"center"} spacing={2} sx={{width: {xs: "100%", md: "35%"}, mx: "auto", minHeight: "100dvh"}} >

            <IconButton sx={{height: "30vh", width: "auto"}} onClick={() => {nav("/")}}>
                <Box
                    component={"img"}
                    src={logo}
                    alt="LogoImage"
                    sx={{ height: "100%", width: "auto" }}
                />
            </IconButton>

            <CHTextField
                label="ログインID"
                value={formParams.loginId}
                type={"text"}
                onChange={handleChangeLoginId}
                helperText={formParams.helperTexts.loginId}
                error={formParams.helperTexts.loginId ? true : false}
            />

            <CHTextField
                label="パスワード"
                value={formParams.password}
                type={"password"}
                onChange={handleChangePassword}
                helperText={formParams.helperTexts.password}
                error={formParams.helperTexts.password ? true : false}
            />

            <Box sx={{ display: "flex", justifyContent: "center" }}>
                <CHButton
                    label="ログイン"
                    size={"lg"}
                    onClick={handleLogin}
                />
            </Box>

            <Divider>アカウントをお持ちでない方はこちら</Divider>

            <CHButton
                label="新規登録"
                size={"sm"}
                appearance={"text"}
                link={{to: "/signup"}}
            />
        </Stack>
    )
}

export default LoginPage;
