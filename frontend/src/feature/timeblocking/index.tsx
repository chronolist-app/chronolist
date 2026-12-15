import { DndContext, MouseSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { Box, Stack } from "@mui/material";
import { useState } from "react";

import TimeTable from "./components/TimeTable";
import TimeTableConfigure from "./contexts/TimeTableConfigure";
import { Time } from "@/utils/time";
import BlockAvailable from "./components/BlockAvailable";
import BlocksArea from "./components/BlocksArea";
import TemplateBlockArea from "./components/TemplateBlockArea";
import SelectedTimeBlockId from "./contexts/SelectedTimeBlockId";
import SelectedTemplateBlockId from "./contexts/SelectedTemplateBlockId";
import TimeBlockDetailPanel from "./components/TimeBlockDetailPanel";
import TemplateBlockDetailPanel from "./components/TemplateBlockDetailPanel";
import { TRASH_ID } from "./static/droppableId";


const TimeBlockingPage = () => {

    const [ timeTableId, setTimeTableId ] = useState(-1);

    const tableConfig = {
        timeTableId,
        gridSize: 1,
        tableHeight: 2000,
        tableWidth: "100%",
        startTime: new Time(0, 0),
        slotMinutes: 30,
        slotHeight: 2000 * 30 / (24 * 60),
        setTimeTableId,
    };

    const [ selectedTimeBlockId, setSelectedTimeBlockId ] = useState<number | null>(null);
    const [ selectedTemplateBlockId, setSelectedTemplateBlockId ] = useState<number | null>(null);

    const mouseSensor = useSensor(MouseSensor, {activationConstraint: {distance: 10}});
    const sensors = useSensors(mouseSensor);

    return (
        
        <DndContext
            collisionDetection={args => {
                const collisions = pointerWithin(args);
                const trash = collisions.find(collision => collision.id === TRASH_ID);
                return trash ? [trash] : collisions;
            }}
            onDragEnd={(event) => {console.log(event)}}
            sensors={sensors}
        >
            <TimeTableConfigure value={tableConfig}>
                <SelectedTimeBlockId value={{ selectedTimeBlockId, setSelectedTimeBlockId }}>
                    <SelectedTemplateBlockId value={{ selectedTemplateBlockId, setSelectedTemplateBlockId }}>
                            <BlockAvailable>
                            <Stack direction={"row"} sx={{ width: "100%", height: "100%", minHeight: 0, flexShrink: 0 }}>
                                <Box sx={{ height: "100%", width: "50%", minHeight: 0, minWidth: 0 }}><TimeTable /></Box>
                                <Stack
                                    sx={{
                                        height: "100%",
                                        width: "50%",
                                        minHeight: 0,
                                        minWidth: 0,
                                        border: "1px solid red",
                                    }}
                                >
                                    <BlocksArea />
                                    <TemplateBlockArea />
                                </Stack>
                            </Stack>
                            <TimeBlockDetailPanel />
                            <TemplateBlockDetailPanel />
                        </BlockAvailable>
                    </SelectedTemplateBlockId>
                </SelectedTimeBlockId>
            </TimeTableConfigure>
        </DndContext>
    )
}

export default TimeBlockingPage;
