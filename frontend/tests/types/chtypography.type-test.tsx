import CHTypography, { type CHTypographyProps } from "../../src/components/CHTypography";
import EditableText from "../../src/components/EditableText";
import EditableDateText from "../../src/components/EditableDateText";
import EditableTimeText from "../../src/components/EditableTimeText";
import EditableNumberText from "../../src/components/EditableNumberText";

const valid = <CHTypography variant="title" as="h6" color="muted" weight="medium" id="title"
    style={{ color: "red" }} onClick={event => { const element: HTMLElement = event.currentTarget; element.focus(); }}>文字</CHTypography>;
const props: CHTypographyProps = { as: "dt", "aria-label": "見出し", children: "用語" };
// @ts-expect-error MUIのsxは公開しない
const sx = <CHTypography sx={{ color: "red" }} />;
// @ts-expect-error MUIのslotPropsは公開しない
const slots = <CHTypography slotProps={{ root: {} }} />;
// @ts-expect-error MUIのcomponentは公開しない
const component = <CHTypography component="h1" />;
// @ts-expect-error テーマのvariantを直接公開しない
const variant = <CHTypography variant="h6" />;
void [valid, props, sx, slots, component, variant];

const displayTitle = <CHTypography variant="displayTitle" as="h2" />;
const label = <CHTypography variant="label" as="span" />;
const inherit = <CHTypography variant="inherit" as="dt" style={{ fontSize: 20 }} />;
// @ts-expect-error MUIのh2は用途variantに含めない
const h2 = <CHTypography variant="h2" />;
void [displayTitle, label, inherit, h2];


const validEditableText = <EditableText variant="inherit" as="span" style={{ fontSize: 24 }} className="文字" />;
// @ts-expect-error EditableTextの公開APIにMUI sxは含めない
const sxEditableText = <EditableText sx={{ fontSize: 24 }} />;
// @ts-expect-error EditableTextの公開APIにMUI componentは含めない
const componentEditableText = <EditableText component="h2" />;
// @ts-expect-error EditableTextの公開APIにMUI variantは含めない
const variantEditableText = <EditableText variant="h2" />;
void [validEditableText, sxEditableText, componentEditableText, variantEditableText];

const validEditableDateText = <EditableDateText variant="inherit" as="span" style={{ fontSize: 24 }} className="文字" />;
// @ts-expect-error EditableDateTextの公開APIにMUI sxは含めない
const sxEditableDateText = <EditableDateText sx={{ fontSize: 24 }} />;
// @ts-expect-error EditableDateTextの公開APIにMUI componentは含めない
const componentEditableDateText = <EditableDateText component="h2" />;
// @ts-expect-error EditableDateTextの公開APIにMUI variantは含めない
const variantEditableDateText = <EditableDateText variant="h2" />;
void [validEditableDateText, sxEditableDateText, componentEditableDateText, variantEditableDateText];

const validEditableTimeText = <EditableTimeText variant="inherit" as="span" style={{ fontSize: 24 }} className="文字" />;
// @ts-expect-error EditableTimeTextの公開APIにMUI sxは含めない
const sxEditableTimeText = <EditableTimeText sx={{ fontSize: 24 }} />;
// @ts-expect-error EditableTimeTextの公開APIにMUI componentは含めない
const componentEditableTimeText = <EditableTimeText component="h2" />;
// @ts-expect-error EditableTimeTextの公開APIにMUI variantは含めない
const variantEditableTimeText = <EditableTimeText variant="h2" />;
void [validEditableTimeText, sxEditableTimeText, componentEditableTimeText, variantEditableTimeText];

const validEditableNumberText = <EditableNumberText variant="inherit" as="span" style={{ fontSize: 24 }} className="文字" />;
// @ts-expect-error EditableNumberTextの公開APIにMUI sxは含めない
const sxEditableNumberText = <EditableNumberText sx={{ fontSize: 24 }} />;
// @ts-expect-error EditableNumberTextの公開APIにMUI componentは含めない
const componentEditableNumberText = <EditableNumberText component="h2" />;
// @ts-expect-error EditableNumberTextの公開APIにMUI variantは含めない
const variantEditableNumberText = <EditableNumberText variant="h2" />;
void [validEditableNumberText, sxEditableNumberText, componentEditableNumberText, variantEditableNumberText];
