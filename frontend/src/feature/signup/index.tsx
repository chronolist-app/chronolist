import CHButton from "@/components/CHButton";
import CHTextField from "@/components/CHTextField";
import myAxios from "@/utils/axios";
import { Box, Divider, Stack } from "@mui/material";
import axios from "axios";
import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { validateLoginId, validatePassword, validatePasswordConfirmation } from "./utils/validate";
import { useSnackbar } from "notistack";
import { CsrfTokenUnavailableError } from "@/utils/csrfTokenManager";
import LogoButton from "@/components/LogoButton";


interface SingnUpFormParam {
    loginId: string;
    password: string;
    confirmation: string;
    loginIdHelperText?: string;
    passwordHelperText?: string;
    confirmationHelpterText?: string;
};

/** アカウント登録用の入力と操作を表示する。 */
const SingnUpPage= () => {

    const nav = useNavigate();
    const { enqueueSnackbar } = useSnackbar();

    const [form, setForm] = useState<SingnUpFormParam>({
        loginId: "",
        password: "",
        confirmation: "",
    });

    const handleSignUp = async () => {
        console.log("---サインアップ処理を開始----------------------------------------")

        const validationResults = {
            loginId: validateLoginId(form.loginId),
            password: validatePassword(form.password),
            confirmation: validatePasswordConfirmation(form.password, form.confirmation),
        };
        if (
            !validationResults.loginId.ok ||
            !validationResults.password.ok ||
            !validationResults.confirmation.ok
        ) {
            setForm((f) => {
                return {
                    ...f,
                    loginIdHelperText: validationResults.loginId.message,
                    passwordHelperText: validationResults.password.message,
                    confirmationHelpterText: validationResults.confirmation.message,
                };
            });
            return;
        }

        const loginId = form.loginId;
        const password = form.password;
        let errMessage: string | undefined;

        try {
            await myAxios({
                url: "/signup",
                method: "post",
                data: {
                    loginId,
                    password,
                },
                withCredentials: true,
            });
            console.log("---サインアップ処理を終了----------------------------------------")
            nav("/");
        } catch (err) {
            // CSRF関連のエラーは共通APIクライアントで通知済み。
            if (err instanceof CsrfTokenUnavailableError) return;
            if (axios.isAxiosError(err)) {
                const status = err.response?.status;
                if (status === 403 && err.response?.data?.code === "CSRF_TOKEN_INVALID") return;

                if (!err.response) {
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
        console.log("---サインアップ処理を終了----------------------------------------");
    };

    const handleChangeLoginId = useCallback(
        ((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const loginId = e.target.value;
            setForm((f) => {
                return {
                    ...f,
                    loginId,
                    loginIdHelperText: "",
                };
            });
        }),
        [setForm]
    );

    const handleBlurLoginId = useCallback(
        (() => {
            const result = validateLoginId(form.loginId);
            if (result.ok) return;
            setForm((f) => {
                return {
                    ...f,
                    loginIdHelperText: result.message,
                }
            });
        }),
        [setForm, form]
    );

    const handleChangePassword = useCallback(
        ((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const password = e.target.value;
            setForm((f) => {
                return {
                    ...f,
                    password,
                    passwordHelperText: "",
                }
            });
        }),
        [setForm]
    );

    const handleBlurPassword = useCallback(
        (() => {
            const result = validatePassword(form.password);
            if (result.ok) return;
            setForm((f) => {
                return {
                    ...f,
                    passwordHelperText: result.message,
                }
            });
        }),
        [setForm, form]
    );

    const handleChangeConfirmation = useCallback(
        ((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const confirmation = e.target.value;
            setForm((f) => {
                return {
                    ...f,
                    confirmation,
                    confirmationHelpterText: "",
                }
            });
        }),
        [setForm]
    );

    const handleBlurConfirmation = useCallback(
        (() => {
            const result = validatePasswordConfirmation(form.password, form.confirmation);
            if (result.ok) return;
            setForm((f) => {
                return {
                    ...f,
                    confirmationHelpterText: result.message,
                }
            });
        }),
        [setForm, form]
    );

    return (
        <Stack
            direction={"column"}
            textAlign={"center"}
            alignItems={"stretch"}
            justifyContent={"center"}
            spacing={2}
            sx={{
                width: {xs: "100%", md: "35%"},
                mx: "auto",
                minHeight: "100dvh",
            }}
        >
            <LogoButton sx={{ height: "30vh", width: "auto" }} />

            <CHTextField
                label="ログインID"
                value={form.loginId}
                type="text"
                onChange={handleChangeLoginId}
                onBlur={handleBlurLoginId}
                helperText={form.loginIdHelperText}
                error={form.loginIdHelperText ? true : false}
            />

            <CHTextField
                label="パスワード"
                value={form.password}
                type="password"
                onChange={handleChangePassword}
                onBlur={handleBlurPassword}
                helperText={form.passwordHelperText}
                error={form.passwordHelperText ? true : false}
            />

            <CHTextField
                label="パスワード"
                value={form.confirmation}
                type="password"
                onChange={handleChangeConfirmation}
                onBlur={handleBlurConfirmation}
                helperText={form.confirmationHelpterText}
                error={form.confirmationHelpterText ? true : false}
            />

            <Box>
                <CHButton
                    label="新規登録"
                    size="lg"
                    onClick={handleSignUp}
                />
            </Box>

            <Divider>既にアカウントをお持ちの方はこちら</Divider>

            <Box>
                <CHButton
                    label="ログイン"
                    size={"sm"}
                    appearance="text"
                    link={{to: "/signup"}}
                />
            </Box>
        </Stack>
    )
}

export default SingnUpPage;
