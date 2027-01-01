import { useEffect, useState } from "react";
import axios from "@/utils/axios";
import type { MeResponse } from "../types";

type CurrentUser = { status: "idle" | "loading" | "error" } | { status: "success"; loginId: string };

/** 開くたびに本人情報を取得し、閉じた回の通信と状態を破棄する。 */
export function useCurrentUser(open: boolean): CurrentUser {
    const [user, setUser] = useState<CurrentUser>({ status: "idle" });

    useEffect(() => {
        if (!open) {
            setUser({ status: "idle" });
            return;
        }
        const controller = new AbortController();
        setUser({ status: "loading" });
        void axios.get<MeResponse>("me", { signal: controller.signal }).then(response => {
            if (!controller.signal.aborted) setUser({ status: "success", loginId: response.data.loginId });
        }).catch(() => {
            if (!controller.signal.aborted) setUser({ status: "error" });
        });
        return () => controller.abort();
    }, [open]);

    return open ? user : { status: "idle" };
}
