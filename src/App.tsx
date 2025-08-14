import { useSetState } from '@mantine/hooks';
// SceneProperties type for animation/canvas settings
export type SceneProperties = {
    canvasWidth: number;
    canvasHeight: number;
    animationDurationSeconds: number;
    outputFrameRate: number;
};
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';
import { useListState } from '@mantine/hooks'; // Import useListState
import CanvasFFmpegRecorder from './components/CanvasFFmpegRecorder';
import Timeline from './components/Timeline';

// Keyframe type for position animation
export type KeyFrame = {
    frame: number;
    value: number;
};

// Define the base Shape interface
export type Shape = {
    id: string; // Unique identifier for each shape
    x: KeyFrame[]; // Keyframes for x position
    y: KeyFrame[]; // Keyframes for y position
    type: 'rectangle' | 'circle'; // Extend this as more shapes are added
    start: number; // First frame to draw this shape
    end: number;   // Last frame to draw this shape
    color: string;
};

// Define the Rectangle specific properties
export type Rectangle = Shape & {
    type: 'rectangle';
    width: number;
    height: number;
};

// Define the Circle specific properties
export type Circle = Shape & {
    type: 'circle';
    radius: number;
};

import { useState, useEffect } from 'react';

function App() {
    // Scene/canvas properties state
    const [sceneProperties] = useSetState<SceneProperties>({
        canvasWidth: 640,
        canvasHeight: 360,
        animationDurationSeconds: 5,
        outputFrameRate: 30,
    });

    // Convert animationScene to useListState for interactivity
    const [scene, sceneHandlers] = useListState<Shape>([
        {
            id: 'animatedRect',
            type: 'rectangle',
            x: [
                { frame: 0, value: 50 },
                { frame: 30, value: 300 },
                { frame: 150, value: 100 }
            ],
            y: [
                { frame: 0, value: 100 },
                { frame: 75, value: 200 },
                { frame: 150, value: 50 }
            ],
            width: 50,
            height: 50,
            color: '#ff0000',
            start: 0,
            end: 100,
        } as Rectangle,
        {
            id: 'animatedCircle',
            type: 'circle',
            x: [
                { frame: 0, value: 200 },
                { frame: 75, value: 400 },
                { frame: 150, value: 200 }
            ],
            y: [
                { frame: 0, value: 150 },
                { frame: 75, value: 50 },
                { frame: 150, value: 150 }
            ],
            radius: 100,
            color: '#000000',
            start: 50,
            end: 150,
        } as Circle,
    ]);


    // Lift currentDisplayFrame state up to App
    const [currentDisplayFrame, setCurrentDisplayFrame] = useState(0);

    // Keyframe selection state: { shapeId, property, keyframeIndex }
    const [selectedKeyframes, selectedKeyframeHandlers] = useListState<{
        shapeId: string;
        property: 'x' | 'y';
        keyframeIndex: number;
    }>([]);

    // Delete selected keyframes on Delete/Backspace
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedKeyframes.length > 0) {
                sceneHandlers.setState(current => {
                    const updated = [...current];
                    // Remove keyframes in reverse order to avoid index shift
                    const sorted = [...selectedKeyframes].sort((a, b) => b.keyframeIndex - a.keyframeIndex);
                    for (const sel of sorted) {
                        const shapeIdx = updated.findIndex(s => s.id === sel.shapeId);
                        if (shapeIdx !== -1) {
                            const propArr = [...updated[shapeIdx][sel.property]];
                            if (propArr[sel.keyframeIndex]) {
                                propArr.splice(sel.keyframeIndex, 1);
                                updated[shapeIdx] = {
                                    ...updated[shapeIdx],
                                    [sel.property]: propArr
                                };
                            }
                        }
                    }
                    return updated;
                });
                selectedKeyframeHandlers.setState([]);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [sceneHandlers, selectedKeyframes, selectedKeyframeHandlers]);

    return (
        <MantineProvider>
            <Timeline
                scene={scene}
                sceneHandlers={sceneHandlers}
                animationDurationSeconds={sceneProperties.animationDurationSeconds}
                outputFrameRate={sceneProperties.outputFrameRate}
                currentDisplayFrame={currentDisplayFrame}
                setCurrentDisplayFrame={setCurrentDisplayFrame}
                selectedKeyframes={selectedKeyframes}
                selectedKeyframeHandlers={selectedKeyframeHandlers}
            />
            <CanvasFFmpegRecorder
                canvasWidth={sceneProperties.canvasWidth}
                canvasHeight={sceneProperties.canvasHeight}
                animationDurationSeconds={sceneProperties.animationDurationSeconds}
                outputFrameRate={sceneProperties.outputFrameRate}
                scene={scene}
                currentDisplayFrame={currentDisplayFrame}
                setCurrentDisplayFrame={setCurrentDisplayFrame}
            />
        </MantineProvider>
    );
}

export default App;
