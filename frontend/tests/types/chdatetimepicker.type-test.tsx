import dayjs from "dayjs";
import CHDateTimePicker, { type CHDateTimePickerProps } from "../../src/components/CHDateTimePicker";

const props: CHDateTimePickerProps = { value: new Date(), onChange: value => { const date: Date | null = value; void date; } };
const normal = <CHDateTimePicker {...props} label="日時" helperText="説明" mode="datetime" autoFocus className="date-time" style={{ width: 240 }} onEditComplete={value => { const date: Date | null = value; void date; }} required disabled readOnly error size="small" fullWidth id="start" name="start" aria-label="開始" aria-describedby="help" aria-labelledby="label" />;
const empty = <CHDateTimePicker value={null} onChange={() => {}} mode="date" size="medium" />;
// @ts-expect-error 制御値は必須
const missingValue = <CHDateTimePicker onChange={() => {}} />;
// @ts-expect-error 更新通知は必須
const missingChange = <CHDateTimePicker value={null} />;
// @ts-expect-error Dayjsを公開値にしない
const dayjsValue = <CHDateTimePicker {...props} value={dayjs()} />;
// @ts-expect-error 非制御値は公開しない
const defaultValue = <CHDateTimePicker {...props} defaultValue={new Date()} />;
// @ts-expect-error MUI固有のPropsは公開しない
const sx = <CHDateTimePicker {...props} sx={{ color: "red" }} />;
// @ts-expect-error MUI固有のslotPropsは公開しない
const slots = <CHDateTimePicker {...props} slotProps={{}} />;
// @ts-expect-error 値のundefinedは非対応
const undefinedValue = <CHDateTimePicker {...props} value={undefined} />;
// @ts-expect-error aria-invalidはerrorと解析状態から内部で管理する
const invalid: CHDateTimePickerProps = { ...props, "aria-invalid": true };
const time = <CHDateTimePicker {...props} mode="time" />;
// @ts-expect-error 書式は部品内部で管理する
const format = <CHDateTimePicker {...props} format="YYYY/MM/DD" />;
void [normal, empty, time, format, missingValue, missingChange, dayjsValue, defaultValue, sx, slots, undefinedValue, invalid];
