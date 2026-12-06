import CHButton from "@/components/CHButton";
import CHTextField from "@/components/CHTextField";
import CHTypography from "@/components/CHTypography";
import { customizedFetch } from "@/utils/fetch";
import { Box, Divider, IconButton, Stack } from "@mui/material";
import axios from "axios";
import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";
import { useSnackbar } from "notistack";


const LOGIN_ID_REQUIRED_MESSAGE = "ログインIDは必須です";
const PASSWORD_ID_REQUIRED_MESSAGE = "パスワードは必須です"

/** ログイン情報の入力と認証操作を表示する。 */
const LoginPage = () => {

    const nav = useNavigate();
    const { enqueueSnackbar } = useSnackbar();

    const handleLogin = async () => {
        
        // バリデーション
        // 空欄チェックのみ
        if (formParams.loginId === "" || formParams.password === "") {
            setFormParams((fp) => {
                return {
                    ...fp,
                    helperTexts: {
                        loginId: formParams.loginId === "" ? LOGIN_ID_REQUIRED_MESSAGE : undefined,
                        password: formParams.password === "" ? PASSWORD_ID_REQUIRED_MESSAGE : undefined,
                    }
                };
            });
            return;
        };

        console.log("---ログイン処理を開始----------------------------------------")
        let errMessage: string | undefined;
        try {
            await customizedFetch({
                url: "/login",
                method: "POST",
                data: {
                    loginId: formParams.loginId,
                    password: formParams.password,
                },
            });

            // ログイン成功時処理
            console.log("ログイン成功");
            nav("/")

        } catch (err) {
            if (axios.isAxiosError(err)) {
                const status = err.response?.status;

                // 入力値によるエラー
                if (status === 401) {
                    errMessage = "ログインIDまたはパスワードが不正です";
                    console.log(errMessage);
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
            const processedText = e.target.value.trim();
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
            setFormParams((fp) => {
                return {
                    ...fp,
                    password: e.target.value.trim(),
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

            <CHTypography variant="pageTitle">ログイン</CHTypography>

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

            <CHButton
                label="ログイン"
                size={"lg"}
                onClick={handleLogin}
            />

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
