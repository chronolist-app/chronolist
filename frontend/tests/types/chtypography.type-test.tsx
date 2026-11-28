import CHTypography, { type CHTypographyProps } from "../../src/components/CHTypography";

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
