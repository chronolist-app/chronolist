import CHDatePicker, { type CHDatePickerProps } from '../../src/components/CHDatePicker';

export const selection = <CHDatePicker value={null} onChange={() => {}} onSelectionConfirm={value => { const date: Date = value; void date; }} />;

const props: CHDatePickerProps = { value: new Date(), onChange: value => { const date: Date | null = value; void date; }, locale: 'ja', dateFormat: 'iso', minDate: new Date(), 'aria-label': '日付', 'aria-describedby': 'description' };
export const valid = <><CHDatePicker {...props} autoFocus className="date" style={{ width: '100%' }} onEditComplete={value => { const date: Date | null = value; void date; }} /><CHDatePicker value={null} onChange={() => {}} locale="en" dateFormat="locale" /></>;
// @ts-expect-error 文字列値は公開しない。
export const stringValue = <CHDatePicker value="2026-01-15" onChange={() => {}} />;
// @ts-expect-error MUIのスタイルAPIは公開しない。
export const sx = <CHDatePicker {...props} sx={{}} />;
// @ts-expect-error MUIのスロットAPIは公開しない。
export const slots = <CHDatePicker {...props} slotProps={{}} />;
// @ts-expect-error アダプターは内部で管理する。
export const adapter = <CHDatePicker {...props} dateAdapter="dayjs" />;
// @ts-expect-error 未対応のロケールは受理しない。
export const locale = <CHDatePicker {...props} locale="fr" />;
