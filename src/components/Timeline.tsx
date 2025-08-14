import React, { useRef } from 'react';
import { Paper, Text, ActionIcon } from '@mantine/core';
import { IconPlayerPlay } from '@tabler/icons-react';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import TimelineDraggable from './TimelineDraggable';
import type { Shape } from '../App';
import type { UseListStateHandlers } from '@mantine/hooks';

interface TimelineProps {
    scene: Shape[];
    sceneHandlers: UseListStateHandlers<Shape>;
    animationDurationSeconds: number;
    outputFrameRate: number;
    currentDisplayFrame: number;
    setCurrentDisplayFrame: (frame: number) => void;
    selectedKeyframes: { shapeId: string; property: 'x' | 'y'; keyframeIndex: number }[];
    selectedKeyframeHandlers: UseListStateHandlers<{ shapeId: string; property: 'x' | 'y'; keyframeIndex: number }>;
}

const Timeline: React.FC<TimelineProps> = ({ scene, sceneHandlers, animationDurationSeconds, outputFrameRate, currentDisplayFrame, setCurrentDisplayFrame, selectedKeyframes, selectedKeyframeHandlers }) => {
    const totalFrames = animationDurationSeconds * outputFrameRate;
    const containerRef = useRef<HTMLDivElement>(null);
    const timelineContainerRef = useRef<HTMLDivElement>(null);

    // Calculate left position for player-head: 0 = 25%, max = 100%
    const playerHeadLeft = 25 + (currentDisplayFrame / totalFrames) * 75;

    // Drag logic for player-head
    const handlePlayerHeadDrag = (e: React.MouseEvent) => {
        e.preventDefault();
        if (!containerRef.current) return;
        const containerRect = containerRef.current.getBoundingClientRect();
        const onMove = (moveEvent: MouseEvent) => {
            const x = moveEvent.clientX - containerRect.left;
            // Only the 25%-100% range is valid for dragging
            const minX = containerRect.width * 0.25;
            const maxX = containerRect.width;
            const clampedX = Math.max(minX, Math.min(maxX, x));
            const percent = (clampedX - minX) / (maxX - minX);
            const frame = Math.round(percent * (totalFrames - 1));
            setCurrentDisplayFrame(frame);
        };
        const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    };

    return (
        <Paper p='lg' style={{ position: 'relative' }}>
            <Text fw={700} mb="sm">Timeline (Drag to reorder)</Text>
            <div style={{ position: 'relative' }} ref={containerRef}>
                {/* Player head and drag handle */}
                <div
                    className="player-head"
                    style={{
                        position: 'absolute',
                        left: `${playerHeadLeft}%`,
                        top: 0,
                        width: 2,
                        height: '100%',
                        background: '#fa5252',
                        zIndex: 10,
                        transition: 'left 0.1s',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        pointerEvents: 'auto',
                    }}
                >
                    <ActionIcon
                        size="md"
                        color="red"
                        variant="filled"
                        style={{ position: 'absolute', top: -18, left: '50%', transform: 'translateX(-50%)', cursor: 'ew-resize', zIndex: 11 }}
                        onMouseDown={handlePlayerHeadDrag}
                        title="Drag to scrub frame"
                    >
                        <IconPlayerPlay style={{ transform: 'rotate(90deg)' }} />
                    </ActionIcon>
                </div>
                <DragDropContext
                    onDragEnd={({ source, destination }) => {
                        if (destination && source.index !== destination.index) {
                            sceneHandlers.reorder({ from: source.index, to: destination.index });
                        }
                    }}
                >
                    <Droppable droppableId="timeline-droppable">
                        {(provided) => (
                            <div ref={provided.innerRef} {...provided.droppableProps}>
                                {scene.map((shape, idx) => (
                                    <TimelineDraggable
                                        key={shape.id}
                                        shape={shape}
                                        idx={idx}
                                        totalFrames={totalFrames}
                                        scene={scene}
                                        sceneHandlers={sceneHandlers}
                                        timelineContainerRef={timelineContainerRef}
                                        currentDisplayFrame={currentDisplayFrame}
                                        selectedKeyframes={selectedKeyframes}
                                        selectedKeyframeHandlers={selectedKeyframeHandlers}
                                    />
                                ))}
                                {provided.placeholder}
                            </div>
                        )}
                    </Droppable>
                </DragDropContext>
            </div>
        </Paper>
    );
};

export default Timeline;
