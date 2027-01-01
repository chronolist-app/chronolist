import Button from "@mui/material/Button";
import type { SxProps, Theme } from "@mui/material/styles";
import type { MouseEventHandler, ReactNode } from "react";
import { Link } from "react-router-dom";

export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";
export type ButtonVariant = "primary" | "secondary" | "danger" | "accent";
export type ButtonAppearance = "contained" | "outlined" | "text";

type CommonButtonProps = {
    label: string;
    size?: ButtonSize;
    variant?: ButtonVariant;
    appearance?: ButtonAppearance;
    startIcon?: ReactNode;
};

/** 共通の外観と、通常ボタンまたはアプリ内リンクの操作を指定する。 */
export type CHButtonProps = CommonButtonProps & ({
    link?: never;
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    onClick?: MouseEventHandler<HTMLButtonElement>;
} | {
    link: { to: string; state?: unknown };
    type?: never;
    disabled?: never;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
});

type SizeDimensions = {
    minHeight: number;
    paddingInline: number;
    fontSize: number;
    iconSize: number;
};

type ResponsiveDimensions = {
    mobile: SizeDimensions;
    desktop: SizeDimensions;
};

type ButtonPalette = {
    onBase: string;
    base: string;
    hover: string;
    active: string;
    light: string;
    pressed: string;
};

// MUIのxs/smブレークポイントでモバイル/デスクトップの寸法を切り替える。
const SIZES = {
    xs: {
        mobile: { minHeight: 44, paddingInline: 12, fontSize: 13, iconSize: 13 },
        desktop: { minHeight: 28, paddingInline: 8, fontSize: 12, iconSize: 12 },
    },
    sm: {
        mobile: { minHeight: 48, paddingInline: 16, fontSize: 14, iconSize: 14 },
        desktop: { minHeight: 32, paddingInline: 12, fontSize: 13, iconSize: 13 },
    },
    md: {
        mobile: { minHeight: 52, paddingInline: 20, fontSize: 15, iconSize: 15 },
        desktop: { minHeight: 36, paddingInline: 16, fontSize: 14, iconSize: 14 },
    },
    lg: {
        mobile: { minHeight: 56, paddingInline: 24, fontSize: 16, iconSize: 16 },
        desktop: { minHeight: 40, paddingInline: 20, fontSize: 15, iconSize: 15 },
    },
    xl: {
        mobile: { minHeight: 60, paddingInline: 28, fontSize: 17, iconSize: 17 },
        desktop: { minHeight: 44, paddingInline: 24, fontSize: 16, iconSize: 16 },
    },
} satisfies Record<ButtonSize, ResponsiveDimensions>;

const COLORS = {
    primary: { onBase: "#FFFFFF", base: "#1976D2", hover: "#1565C0", active: "#0D47A1", light: "#E3F2FD", pressed: "#BBDEFB" },
    secondary: { onBase: "#FFFFFF", base: "#475569", hover: "#334155", active: "#1E293B", light: "#F1F5F9", pressed: "#E2E8F0" },
    danger: { onBase: "#FFFFFF", base: "#D32F2F", hover: "#C62828", active: "#B71C1C", light: "#FFEBEE", pressed: "#FFCDD2" },
    accent: { onBase: "#0F172A", base: "#7DD3FC", hover: "#38BDF8", active: "#0EA5E9", light: "#0C4A6E", pressed: "#082F49" },
} satisfies Record<ButtonVariant, ButtonPalette>;

/** アプリ共通のサイズ・状態色でラベル付きボタンを表示する。 */
const CHButton = ({
    label,
    size = "md",
    variant = "primary",
    appearance = "contained",
    startIcon,
    ...action
}: CHButtonProps) => {
    const dimensions = SIZES[size];
    const palette = COLORS[variant];
    const contained = appearance === "contained";
    const outlined = appearance === "outlined";
    const hasStartIcon = startIcon != null && typeof startIcon !== "boolean" && startIcon !== "";
    const iconSize = { xs: `${dimensions.mobile.iconSize}px`, sm: `${dimensions.desktop.iconSize}px` };

    const style: SxProps<Theme> = {
        minHeight: { xs: `${dimensions.mobile.minHeight}px`, sm: `${dimensions.desktop.minHeight}px` },
        paddingX: { xs: `${dimensions.mobile.paddingInline}px`, sm: `${dimensions.desktop.paddingInline}px` },
        paddingY: { xs: "6px", sm: "4px" },
        fontSize: { xs: `${dimensions.mobile.fontSize / 16}rem`, sm: `${dimensions.desktop.fontSize / 16}rem` },
        fontWeight: 500,
        lineHeight: 1.5,
        textTransform: "none",
        borderRadius: "8px",
        boxShadow: "none",
        width: "auto",
        minWidth: 0,
        maxWidth: "100%",
        whiteSpace: "normal",
        overflowWrap: "anywhere",
        display: "inline-flex",
        justifyContent: "center",
        alignItems: "center",
        gap: "2px",
        color: contained ? palette.onBase : palette.base,
        backgroundColor: contained ? palette.base : "transparent",
        border: outlined ? `1px solid ${palette.base}` : "1px solid transparent",
        "&:hover": {
            backgroundColor: contained ? palette.hover : palette.light,
            boxShadow: "none",
        },
        "&:active": {
            backgroundColor: contained ? palette.active : palette.pressed,
            boxShadow: "none",
        },
        "&.Mui-focusVisible": {
            outline: `2px solid ${palette.base}`,
            outlineOffset: "2px",
        },
        "&.Mui-disabled": {
            color: "#6B7280",
            backgroundColor: contained ? "#E5E7EB" : "transparent",
            borderColor: outlined ? "#D1D5DB" : "transparent",
        },
        "& .CHButton-icon": {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            width: iconSize,
            height: iconSize,
            fontSize: iconSize,
            // MUIアイコンや呼出元のインライン寸法も共通サイズに揃える。
            "& > *": { width: "100% !important", height: "100% !important", fontSize: "inherit" },
        },
        "& .CHButton-label": { minWidth: 0 },
    };
    const children = <>
        {hasStartIcon && <span className="CHButton-icon" aria-hidden="true">{startIcon}</span>}
        <span className="CHButton-label">{label}</span>
    </>;

    return action.link ? (
        <Button component={Link} to={action.link.to} state={action.link.state} onClick={action.onClick}
            variant={appearance} disableElevation disableRipple sx={style}>{children}</Button>
    ) : (
        <Button type={action.type ?? "button"} disabled={action.disabled ?? false} onClick={action.onClick}
            variant={appearance} disableElevation disableRipple sx={style}>{children}</Button>
    );
};

export default CHButton;
