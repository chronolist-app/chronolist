import type { ReactNode } from "react";
import type { ButtonVariant } from "@/components/CHButton";


export interface ModalProps {
    title: string;
    isOpen?: boolean;
    id?: string;
    className?: string;
    acceptButtonlabel?: string;
    /** 決定操作の用途。削除などの破壊的操作ではdangerを指定する。 */
    acceptButtonVariant?: ButtonVariant;
    onAccept?: () => void;
    cancelButtonlabel?: string;
    onCancel?: () => void;
    onClose?: () => void;
    children?: ReactNode | ReactNode[];
}
