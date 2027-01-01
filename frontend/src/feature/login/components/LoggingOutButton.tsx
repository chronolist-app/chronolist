import CHButton from "@/components/CHButton";
import axios from "@/utils/axios";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getApiNotice, notifyApiNotice } from "@/utils/apiNotice"
import { useSnackbar } from "notistack";

/**
 * ログアウト処理を行うための関数及び処理中であるかどうかを示す値を返すフック
 * 
 * @returns ログアウト処理中を表す値とログアウト処理を行う関数を保持する連想配列
 */
const useLogout = () => {
    
    const nav = useNavigate();
    const { enqueueSnackbar } = useSnackbar();
    const [isLoggingOut, setLoggingOut] = useState(false);

    const logout = async () => {
        setLoggingOut(true);
        try {
            await axios.post("logout");
            enqueueSnackbar("ログアウトしました", {variant: "success"})
            nav("/");
        } catch {
            if (!getApiNotice()) notifyApiNotice("ログアウトできませんでした。もう一度お試しください。");
        } finally {
            setLoggingOut(false);
        }
    };

    return {
        isLoggingOut,
        logout,
    };
};

/**
 * ログアウト処理を行うコンポーネント  
 * @returns ログアウトボタンコンポーネント
 */
const LogoutButton = ({ appearance = "default" }: { appearance?: "default" | "drawer" }) => {

    const { isLoggingOut, logout } = useLogout();

    const inDrawer = appearance === "drawer";

    return (
        <CHButton
            variant={inDrawer ? "accent" : "secondary"}
            size={inDrawer ? "xl" : "md"}
            disabled={isLoggingOut}
            onClick={logout}
            label="ログアウト"
        />
    );
};

export default LogoutButton;
