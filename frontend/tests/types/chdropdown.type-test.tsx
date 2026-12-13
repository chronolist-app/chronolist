import CHDropdown, { type CHDropdownProps } from "../../src/components/CHDropdown";
import { PriorityEnum as Priority, type Priority as PriorityValue } from "../../src/types/todolist/statics";

const options = [{ value: "HIGH", label: "高" }, { value: "LOW", label: "低" }] as const;
const enumOptions = [{ value: Priority.HIGH, label: "高" }, { value: Priority.MIDDLE, label: "中" }, { value: Priority.LOW, label: "低" }] as const;
const enumValue = <CHDropdown options={enumOptions} value={Priority.HIGH} onChange={value => { const priority: PriorityValue = value; void priority; }} />;
const explicitEnum = <CHDropdown<PriorityValue> options={enumOptions} value="" onChange={value => { const priority: PriorityValue = value; void priority; }} />;
const valid = <CHDropdown options={options} value="HIGH" onChange={value => { const priority: "HIGH" | "LOW" = value; void priority; }}
    onBlur={event => { const select: HTMLDivElement = event.currentTarget; void select; }} />;
// @ts-expect-error optionsから推論した値だけを受け付ける
const mismatch = <CHDropdown options={options} value="OTHER" onChange={() => {}} />;
// @ts-expect-error controlledのみ
const defaults = <CHDropdown options={options} value="" onChange={() => {}} defaultValue="HIGH" />;
// @ts-expect-error MUI属性は公開しない
const sx = <CHDropdown options={options} value="" onChange={() => {}} sx={{}} />;
// @ts-expect-error MUI属性は公開しない
const slots = <CHDropdown options={options} value="" onChange={() => {}} slotProps={{}} />;
// @ts-expect-error 複数選択は対象外
const multiple = <CHDropdown options={options} value="" onChange={() => {}} multiple />;
// @ts-expect-error aria-invalidはerrorから管理する
const invalid: CHDropdownProps<string> = { options, value: "", onChange: () => {}, "aria-invalid": true };
void [valid, enumValue, explicitEnum, mismatch, defaults, sx, slots, multiple, invalid];

const nodeLabel = <CHDropdown options={[{ value: "HIGH", label: <span>高</span> }]} value="HIGH" onChange={() => {}} onFocus={event => {
// @ts-expect-error 表示要素はselectではない
const select: HTMLSelectElement = event.currentTarget; void select;
}} onKeyDown={event => { const display: HTMLDivElement = event.currentTarget; void display; }} />;
void nodeLabel;
