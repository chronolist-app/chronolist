import { type FC } from "react"
import EditableText from "@/components/EditableText";
import type { CSSProperties } from "react";

type TitleProps = {
    text?: string,
    setText?: (text: string) => void
}

/** タイムブロックの大きなタイトルを編集する。 */
const Title: FC<TitleProps> = ({ text, setText }) => {
    const style: CSSProperties = {
        fontSize: "3rem",
        fontWeight: "bold",
    }
    return (
        <>
            <EditableText value={text} onChange={setText} style={style} />
        </>
    )
};

export default Title;