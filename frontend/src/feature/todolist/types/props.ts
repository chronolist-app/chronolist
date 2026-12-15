import type { DueKind } from "@/feature/todolist/types/statics";
import type { ToDoTask } from "@/feature/todolist/types/todotask";

/**
 * ToDo行コンポーネントに渡されるタスク情報のプロパティ型。
 */
export type ToDoRowProps = {
    toDoTask: ToDoTask;
};

/**
 * 期限表示テキストコンポーネントに渡される期限情報のプロパティ型。
 */
export type DueDisplayTextProps = {
    dueKind: DueKind;
    dueDate: string | null;
    dueTime: string | null;
};
