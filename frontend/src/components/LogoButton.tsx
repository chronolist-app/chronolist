import { Box, IconButton, type SxProps } from "@mui/material"
import { useNavigate } from "react-router-dom"
import logo from "@/assets/logo.png";
import type { FC } from "react";


/** ホーム画面へ移動するロゴボタンを表示する。 */
const LogoButton: FC<{sx?: SxProps}> = ({
    sx
}) => {
    const nav = useNavigate()
    return (
        <IconButton sx={sx} onClick={() => {nav("/")}}>
            <Box
                component={"img"}
                src={logo}
                alt="LogoImage"
                sx={{ height: "100%", width: "auto"}}
            />
        </IconButton>
    )
};

export default LogoButton;
