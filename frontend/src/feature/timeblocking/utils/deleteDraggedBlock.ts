import type { DraggableBlock } from "../types/blockSourceTypes";

/** ドラッグ元の保存済みブロックを削除し、成功した対象だけを返す。 */
export const deleteDraggedBlock = async (source: DraggableBlock, api: {
    deleteTimeBlock: (id: number) => Promise<void>;
    deleteTemplateBlock: (id: number) => Promise<void>;
}): Promise<{ kind: "timeBlock" | "templateBlock"; id: number }> => {
    if (source.fromTemplateBlockSource) {
        const id = source.fromTemplateBlockSource.id;
        await api.deleteTemplateBlock(id);
        return { kind: "templateBlock", id };
    }
    await api.deleteTimeBlock(source.id);
    return { kind: "timeBlock", id: source.id };
};
