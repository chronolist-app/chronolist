import { useEffect, useState } from "react";

import type { ToDoTask } from "@/feature/todolist/types/todotask";
import { SelectedToDoTaskContext } from "./components/selected-todotask-context";
import AllToDoTasksContext from "./components/all-todotasks-context";
import ToDoTable from "./components/todotable";
import TaskDetailDisplay from "./components/task-detail-display";
import useFetch from "@/utils/fetch";
import type { GetAllApi } from "@/types/todolist/api";
import toToDoTask from "@/api/mapper/toDoListMapper";
import { updateTask as updateTaskApi } from "./api/update-api";
import { Box, Stack } from "@mui/material";
import Buttons from "./components/buttons";
import RegisterModal from "./components/modals/register-modal";
import DeleteModal from "./components/modals/delete-modal";


const TODOLIST_PAGE_ID = "todolist-page";

const ToDoListPage = () => {

    
    const [allTasks, setAllTasks] = useState<ToDoTask[]>([]);
    const updateTask = (updatedTask: ToDoTask, callApi?: boolean) => {
        setAllTasks(allTasks.map(task => task.id === updatedTask.id ? updatedTask : task));
        if (callApi) updateTaskApi(updatedTask);
    };
    
    const { data, isLoading, error } = useFetch<GetAllApi[]>(
        "todolist/getAll",
        "GET",
    );

    useEffect(() => {
        if (error) throw error;
        if (data) setAllTasks(data.map(toToDoTask));
    }, [ isLoading ])

    const [ selectedTaskId, setSelectedTaskId ] = useState<number | null>(null);

    const [ showRegisterModal, setShowRegisterModal ] = useState(false);
    const [ showDeleteModal, setShowDeleteModal ] = useState(false);

    return (
        <SelectedToDoTaskContext value={{ id: selectedTaskId, set: setSelectedTaskId }}>
            <AllToDoTasksContext value={{ tasks: allTasks, setTasks: setAllTasks, updateTask}}>
                <Stack id={TODOLIST_PAGE_ID} direction="row" sx={{ flex: 1, minHeight: 0, minWidth: 0, p: 1, fontSize: "clamp(20px, 1.2vw, 40px)" }}>
                    <Stack sx={{ flex: 1, minHeight: 0, minWidth: 0, p: 1, border: 1, borderColor: "text.primary", gap: 1 }}>
                        <Box sx={{ flexShrink: 0 }}><Buttons onRegisterButtonClicked={() => {setShowRegisterModal(true);}} onDeleteButtonClicked={() => {setShowDeleteModal(true)}}/></Box>
                        <ToDoTable />
                    </Stack>
                    <TaskDetailDisplay />
                </Stack>
                <RegisterModal show={showRegisterModal} setShow={setShowRegisterModal} />
                <DeleteModal show={showDeleteModal} setShow={setShowDeleteModal} />
            </AllToDoTasksContext>
        </SelectedToDoTaskContext>
    )
}

export default ToDoListPage;