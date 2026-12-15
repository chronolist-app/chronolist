import { useDroppable } from "@dnd-kit/core";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { Box, Stack, Typography } from "@mui/material";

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
                        <DeleteOutlineIcon />
                        <Typography fontWeight={600}>{isOver ? "ドロップして削除" : "ゴミ箱へドロップ"}</Typography>
                    </Box>
                    {isOver && <Typography variant="body2">確認なしで完全削除</Typography>}
                </Stack>
            </Stack>
        </Box>
    );
};

export default TrashDropZone;
