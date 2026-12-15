import test from "node:test";
import assert from "node:assert/strict";
import { deleteDraggedBlock } from "../src/feature/timeblocking/utils/deleteDraggedBlock.ts";
import type { DraggableBlock, TimeBlockSource } from "../src/feature/timeblocking/types/blockSourceTypes.ts";

const block = (status: "PLACED" | "HOLD"): TimeBlockSource => ({
    id: 7, title: "通常", status, timeTableId: null,
    width: 30, startAt: null, tasks: [], color: "RED",
});
const preview: DraggableBlock = {
    title: "プレビュー", status: "HOLD", timeTableId: null,
    width: 30, startAt: null, tasks: [], color: "RED",
    fromTemplateBlockSource: { id: 7, title: "テンプレート", width: 30, color: "RED" },
};
const cases = [
    { label: "配置済み", source: block("PLACED"), kind: "timeBlock" },
    { label: "置き場", source: block("HOLD"), kind: "timeBlock" },
    { label: "テンプレート", source: preview, kind: "templateBlock" },
] as const;

for (const { label, source, kind } of cases) {
    test(label + "は対応するAPIだけを1回呼び、成功後に元のIDを返す", async () => {
        const calls: { kind: string; id: number }[] = [];
        let resolve!: () => void;
        const pending = new Promise<void>(yes => { resolve = yes; });
        const deletion = deleteDraggedBlock(source, {
            deleteTimeBlock: id => { calls.push({ kind: "timeBlock", id }); return pending; },
            deleteTemplateBlock: id => { calls.push({ kind: "templateBlock", id }); return pending; },
        });
        let completed = false;
        void deletion.then(() => { completed = true; });
        await Promise.resolve();
        assert.equal(completed, false);
        assert.deepEqual(calls, [{ kind, id: 7 }]);
        resolve();
        assert.deepEqual(await deletion, { kind, id: 7 });
    });

    test(label + "の削除失敗は同じ例外を呼出元へ伝播する", async () => {
        const failure = new Error("削除失敗");
        const calls: string[] = [];
        await assert.rejects(deleteDraggedBlock(source, {
            deleteTimeBlock: async () => { calls.push("timeBlock"); throw failure; },
            deleteTemplateBlock: async () => { calls.push("templateBlock"); throw failure; },
        }), error => error === failure);
        assert.deepEqual(calls, [kind]);
    });
}
