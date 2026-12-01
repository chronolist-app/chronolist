import { memo, useContext, type FC } from "react";
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import CHTypography from "@/components/CHTypography";
import { ToDoHeaderDisplayTexts } from "@/feature/todolist/statics/todoheader-statics";
import ToDoRow from "./todotable-components/ToDoRow";
import AllToDoTasksContext from "./all-todotasks-context";

const MemoizedToDoRow = memo(ToDoRow);

/** タスク一覧を、内容に応じた列幅と固定ヘッダーを持つ表で表示する。 */
const ToDoTable: FC = () => {
    const { tasks } = useContext(AllToDoTasksContext);

    return (
        <TableContainer className="todotable" sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: "auto" }}>
            <Table stickyHeader aria-label="ToDo一覧" sx={{
                tableLayout: "auto",
                "& .MuiTableCell-root": { fontSize: "inherit", p: 1, border: 1, borderColor: "divider" },
                "& .MuiTableCell-root:first-of-type, & .MuiTableCell-root:nth-of-type(3), & .MuiTableCell-root:nth-of-type(4)": { width: "1%", whiteSpace: "nowrap" },
            }}>
                <TableHead>
                    <TableRow>
                        <TableCell align="center"><CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.checkbox}</CHTypography></TableCell>
                        <TableCell><CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.title}</CHTypography></TableCell>
                        <TableCell><CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.priority}</CHTypography></TableCell>
                        <TableCell><CHTypography as="span" variant="inherit">{ToDoHeaderDisplayTexts.due}</CHTypography></TableCell>
                    </TableRow>
                </TableHead>
                <TableBody className="todotable-body">
                    {tasks.map(task => <MemoizedToDoRow key={task.id} toDoTask={task} />)}
                </TableBody>
            </Table>
        </TableContainer>
    );
};

export default ToDoTable;
