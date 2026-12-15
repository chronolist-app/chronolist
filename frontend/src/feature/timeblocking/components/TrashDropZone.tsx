import { useDroppable } from "@dnd-kit/core";
import { Box, Stack, SvgIcon, Typography } from "@mui/material";

import { TRASH_ID } from "../static/droppableId";

/** ドラッグ中に画面下部へ表示する完全削除のドロップ領域。 */
const TrashDropZone = () => {
    const { setNodeRef, isOver } = useDroppable({ id: TRASH_ID });

    return (
        <Box
            sx={{
                position: "fixed",
                insetInline: 0,
                bottom: 24,
                display: "flex",
                justifyContent: "center",
                pointerEvents: "none",
                zIndex: theme => theme.zIndex.modal,
            }}
        >
            <Stack
                ref={setNodeRef}
                role="region"
                aria-label="ブロックのゴミ箱"
            >
                <Stack
                    alignItems="center"
                    justifyContent="center"
                    sx={{
                        transform: isOver ? "scale(1.08)" : "none",
                        minWidth: 240,
                        minHeight: 72,
                        px: 3,
                        py: 1,
                        border: "2px",
                        borderStyle: isOver ? "solid" : "dashed",
                        borderColor: isOver ? "error.main" : "text.secondary",
                        borderRadius: 2,
                        bgcolor: isOver ? "error.main" : "background.paper",
                        color: isOver ? "error.contrastText" : "text.primary",
                        boxShadow: isOver ? "0 0 0 6px rgba(211, 47, 47, 0.18)" : 2,
                    }}
                >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <SvgIcon sx={{ overflow: "visible" }}>
                            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6zM8 9h8v10H8z" />
                            <Box
                                component="path"
                                d="M15.5 4l-1-1h-5l-1 1H5v2h14V4z"
                                sx={{
                                    transformOrigin: "5px 6px",
                                    transform: isOver ? "rotate(-35deg)" : "none",
                                    transition: "transform 180ms ease-out",
                                    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                                }}
                            />
                        </SvgIcon>
                        <Typography fontWeight={600}>{isOver ? "ドロップして削除" : "ゴミ箱へドロップ"}</Typography>
                    </Box>
                    {isOver && <Typography variant="body2">確認なしで完全削除</Typography>}
                </Stack>
            </Stack>
        </Box>
    );
};

export default TrashDropZone;
