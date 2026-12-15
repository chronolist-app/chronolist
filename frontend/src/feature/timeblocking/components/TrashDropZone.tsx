import { useDroppable } from "@dnd-kit/core";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { Box, Stack, Typography } from "@mui/material";

import { TRASH_ID } from "../static/droppableId";

/** ドラッグ中に画面下部へ表示する完全削除のドロップ領域。 */
const TrashDropZone = () => {
    const { setNodeRef, isOver } = useDroppable({ id: TRASH_ID });

    return (
        <Stack
            ref={setNodeRef}
            role="region"
            aria-label="ブロックのゴミ箱"
            alignItems="center"
            justifyContent="center"
            sx={{
                position: "fixed",
                left: "50%",
                bottom: 24,
                transform: `translateX(-50%) scale(${isOver ? 1.08 : 1})`,
                zIndex: theme => theme.zIndex.modal,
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
    );
};

export default TrashDropZone;
