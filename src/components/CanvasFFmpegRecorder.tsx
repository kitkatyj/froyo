import React, { useRef, useState, useEffect, useCallback } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { interpolateKeyframes } from '../utils';

// Mantine UI Imports
import { Button, Progress, Text, Paper, Group, Stack, Box, Loader, Slider } from '@mantine/core';
import { Modal } from '@mantine/core';

// Import Shape, Rectangle, and Circle interfaces using 'type' from App.tsx
import type { Shape, Rectangle, Circle } from '../App';

// Type guard to check if a shape is a Rectangle
function isRectangle(shape: Shape): shape is Rectangle {
    return shape.type === 'rectangle';
}

// Type guard to check if a shape is a Circle
function isCircle(shape: Shape): shape is Circle {
    return shape.type === 'circle';
}

// Define interfaces for props for better type safety
interface CanvasFFmpegRecorderProps {
    canvasWidth: number;
    canvasHeight: number;
    animationDurationSeconds: number; // Total duration of animation to capture
    outputFrameRate: number;         // Desired frame rate of the final video
    scene: Shape[];                  // New prop: array of shapes to animate
    currentDisplayFrame: number;
    setCurrentDisplayFrame: React.Dispatch<React.SetStateAction<number>>;
}

const CanvasFFmpegRecorder: React.FC<CanvasFFmpegRecorderProps> = ({
    canvasWidth,
    canvasHeight,
    animationDurationSeconds,
    outputFrameRate,
    scene,
    currentDisplayFrame,
    setCurrentDisplayFrame,
}) => {
    // Refs for DOM elements and FFmpeg instance
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const ffmpegRef = useRef<FFmpeg | null>(null);

    // State variables for UI feedback and video output
    const [loaded, setLoaded] = useState(false); // True when FFmpeg core is loaded
    const [loadingMessage, setLoadingMessage] = useState<string>(''); // Displays FFmpeg loading progress
    const [progress, setProgress] = useState<number>(0); // Video encoding progress (0-100%)
    const [status, setStatus] = useState<string>('Idle'); // Current status of the process
    const [videoUrl, setVideoUrl] = useState<string | null>(null); // URL of the generated video
    const [showVideoModal, setShowVideoModal] = useState(false); // Controls Modal visibility
    const [isLoadingFFmpeg, setIsLoadingFFmpeg] = useState(false); // New state to track FFmpeg loading specifically

    // Playback state for animation preview
    const [isPlaying, setIsPlaying] = useState(false);
    const playbackIntervalRef = useRef<number | null>(null);

    // Calculate total frames for the animation
    const totalAnimationFrames = Math.floor(animationDurationSeconds * outputFrameRate);

    // 1. Initialize FFmpeg instance and load core files
    const loadFFmpeg = useCallback(async () => {
        if (ffmpegRef.current && loaded) {
            // Already loaded, no need to load again
            return true;
        }

        setIsLoadingFFmpeg(true); // Indicate that FFmpeg loading has started
        setStatus('Loading FFmpeg core...');
        setLoadingMessage('Initializing FFmpeg...');

        // Create a new FFmpeg instance
        const ffmpeg = new FFmpeg();
        ffmpegRef.current = ffmpeg; // Store the instance in a ref

        // Set up log listener to capture FFmpeg's internal messages
        ffmpeg.on('log', ({ message }) => {
            console.log(`FFmpeg Log: ${message}`);
            // Filter out verbose frame/time updates during encoding for cleaner UI messages
            if (!message.includes('frame=') && !message.includes('time=')) {
                setLoadingMessage(message);
            }
        });

        // Set up progress listener to update UI during encoding
        ffmpeg.on('progress', ({ progress }) => {
            const percentage = Math.floor(progress * 100);
            setStatus(`Encoding video: ${percentage}%`);
            if (percentage >= 0 && percentage <= 100) {
                 setProgress(90 + Math.floor(percentage * 0.1));
            }
        });

        try {
            // Define the base URL for FFmpeg core files (multi-threaded ES module distribution)
            const baseURL = 'https://unpkg.com/@ffmpeg/core-mt@0.12.10/dist/esm';

            // Load the FFmpeg core files (JS, WASM, Worker)
            await ffmpeg.load({
                coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
                wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
                workerURL: await toBlobURL(`${baseURL}/ffmpeg-core.worker.js`, 'text/javascript'),
            });

            setLoaded(true); // Mark FFmpeg as loaded
            setStatus('FFmpeg loaded. Ready to generate video.');
            setLoadingMessage(''); // Clear loading message
            console.log('FFmpeg loaded successfully!');
            return true; // Indicate success
        } catch (error) {
            console.error('Failed to load FFmpeg:', error);
            setStatus(`Error loading FFmpeg: ${(error as Error).message}`);
            setLoadingMessage('Error loading FFmpeg. Check console for details.');
            setLoaded(false); // Ensure loaded is false on error
            return false; // Indicate failure
        } finally {
            setIsLoadingFFmpeg(false); // FFmpeg loading finished (success or failure)
        }
    }, [loaded]); // Only depends on 'loaded' state to prevent unnecessary re-creations

    // Effect to load FFmpeg when the component mounts
    useEffect(() => {
        // We removed the automatic loading on mount. loadFFmpeg is now called only by generateVideo.
        // This useEffect is now empty or can be used for other mount-time logic if needed.
    }, []);

    // 2. Animation drawing logic for a single frame (offline rendering)


    const drawAnimationFrame = useCallback((ctx: CanvasRenderingContext2D, frameIndex: number) => {
        const currentTime = frameIndex / outputFrameRate;

        ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        ctx.fillStyle = '#f0f0f0';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        // Iterate through the scene and draw each shape in reverse order, only if within start/end
        [...scene].reverse().forEach(shape => {
            if (frameIndex >= shape.start && frameIndex <= shape.end) {
                const currentX = interpolateKeyframes(shape.x, frameIndex);
                const currentY = interpolateKeyframes(shape.y, frameIndex);

                if (isRectangle(shape)) {
                    ctx.fillStyle = shape.color;
                    ctx.fillRect(currentX, currentY, shape.width, shape.height);
                } else if (isCircle(shape)) {
                    ctx.fillStyle = shape.color;
                    ctx.beginPath();
                    ctx.arc(currentX, currentY, shape.radius, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Add drawing logic for other shape types here
            }
        });

        ctx.fillStyle = 'black';
        ctx.font = '16px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`Frame: ${frameIndex + 1}/${totalAnimationFrames}`, 10, 10);
        ctx.fillText(`Time: ${currentTime.toFixed(2)}s`, 10, 30);

    }, [canvasWidth, canvasHeight, outputFrameRate, totalAnimationFrames, scene]);

    // Effect for initial canvas setup and drawing the first frame, and updating on slider change
    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            canvas.width = canvasWidth;
            canvas.height = canvasHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                // Draw the current display frame (initially 0, then updated by slider)
                drawAnimationFrame(ctx, currentDisplayFrame);
            }
        }
    }, [canvasWidth, canvasHeight, drawAnimationFrame, currentDisplayFrame]);

    // Effect for animation playback
    useEffect(() => {
        if (isPlaying) {
            // Calculate interval based on outputFrameRate
            const interval = 1000 / outputFrameRate;
            playbackIntervalRef.current = window.setInterval(() => {
                setCurrentDisplayFrame(prev => {
                    if (prev < totalAnimationFrames - 1) {
                        return prev + 1;
                    } else {
                        return prev;
                    }
                });
            }, interval);
        } else {
            if (playbackIntervalRef.current !== null) {
                clearInterval(playbackIntervalRef.current);
                playbackIntervalRef.current = null;
            }
        }
        // Cleanup on unmount
        return () => {
            if (playbackIntervalRef.current !== null) {
                clearInterval(playbackIntervalRef.current);
                playbackIntervalRef.current = null;
            }
        };
    }, [isPlaying, outputFrameRate, totalAnimationFrames, setCurrentDisplayFrame]);

    // Stop playback if we reach the last frame
    useEffect(() => {
        if (isPlaying && currentDisplayFrame >= totalAnimationFrames - 1) {
            setIsPlaying(false);
        }
    }, [isPlaying, currentDisplayFrame, totalAnimationFrames]);

    // Handler for slider change
    const handleSliderChange = useCallback((value: number) => {
        setCurrentDisplayFrame(value);
        setIsPlaying(false); // Stop playback if user interacts with slider
    }, []);

    // 3. Generate Video Function
    const generateVideo = useCallback(async () => {
        const canvas = canvasRef.current;

        // Step 1: Ensure FFmpeg is loaded
        if (!loaded) {
            setStatus('FFmpeg not loaded. Loading now...');
            const success = await loadFFmpeg();
            if (!success) {
                // If loading failed, stop here
                return;
            }
        }

        const ffmpeg = ffmpegRef.current; // FFmpeg should now be available

        if (!ffmpeg || !canvas) { // Re-check after potential loading
            setStatus('FFmpeg instance or canvas not ready after loading. Please try again.');
            return;
        }

        setVideoUrl(null);
        setProgress(0);

        setStatus('Clearing previous files from FFmpeg VFS...');
        try {
            const filesAndDirs = await ffmpeg.listDir('/');
            for (const entry of filesAndDirs) {
                if (entry.name !== '.' && entry.name !== '..') {
                    if (entry.isDir) {
                        await ffmpeg.deleteDir(entry.name);
                    } else {
                        await ffmpeg.deleteFile(entry.name);
                    }
                }
            }
            console.log('FFmpeg VFS completely cleared before new run.');
        } catch (e) {
            console.warn('Could not list/clear FFmpeg VFS. It might be empty or an error occurred:', e);
        }

        setStatus('Capturing frames...');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            setStatus('Error: 2D context not available for canvas.');
            return;
        }

        const frameBlobs: Blob[] = [];

        for (let i = 0; i < totalAnimationFrames; i++) {
            drawAnimationFrame(ctx, i);
            const blob: Blob = await new Promise<Blob>((resolve, reject) => {
                canvas.toBlob(blobResult => {
                    if (blobResult) {
                        resolve(blobResult);
                    } else {
                        reject(new Error('Failed to capture canvas frame: toBlob returned null.'));
                    }
                }, 'image/png');
            });
            frameBlobs.push(blob);
            setProgress(Math.floor(((i + 1) / totalAnimationFrames) * 50));
        }

        setStatus('Writing frames to FFmpeg virtual file system...');
        setProgress(50);

        for (let i = 0; i < frameBlobs.length; i++) {
            const fileName = `input_${String(i).padStart(5, '0')}.png`;
            await ffmpeg.writeFile(fileName, await fetchFile(frameBlobs[i]));
            setProgress(50 + Math.floor(((i + 1) / frameBlobs.length) * 40));
        }
        frameBlobs.length = 0;

        setStatus('Encoding video with FFmpeg...');
        setProgress(90);

        const outputFileName = 'canvas_animation.mp4';

        try {
            await ffmpeg.exec([
                '-framerate', String(outputFrameRate),
                '-i', 'input_%05d.png',
                '-c:v', 'libx264',
                '-pix_fmt', 'yuv420p',
                '-preset', 'medium',
                '-crf', '23',
                '-r', String(outputFrameRate),
                outputFileName
            ]);

            setStatus('Reading output video file...');
            const data = await ffmpeg.readFile(outputFileName);

            const videoBlob = new Blob([data], { type: 'video/mp4' });
            const url = URL.createObjectURL(videoBlob);
            setVideoUrl(url);
            setStatus('Video generated successfully!');
            setProgress(100);
            setShowVideoModal(true);

            await ffmpeg.deleteFile(outputFileName);
            for (let i = 0; i < totalAnimationFrames; i++) {
                await ffmpeg.deleteFile(`input_${String(i).padStart(5, '0')}.png`);
            }
            console.log('FFmpeg virtual filesystem cleaned after encoding.');

        } catch (error) {
            console.error('Error during FFmpeg encoding:', error);
            setStatus(`Encoding failed: ${(error as Error).message}`);
            try {
                await ffmpeg.deleteFile(outputFileName).catch(() => {});
                for (let i = 0; i < totalAnimationFrames; i++) {
                    await ffmpeg.deleteFile(`input_${String(i).padStart(5, '0')}.png`).catch(() => {});
                }
                console.warn('FFmpeg virtual filesystem cleanup attempted after error.');
            } catch (cleanupError) {
                console.error('Error during post-encoding cleanup:', cleanupError);
            }
        }
    }, [loaded, loadFFmpeg, ffmpegRef, canvasWidth, canvasHeight, animationDurationSeconds, outputFrameRate, drawAnimationFrame, totalAnimationFrames]);

    return (
        <Paper shadow="md" radius="lg" p="xl" withBorder style={{ maxWidth: 700, width: '100%', margin: '20px auto' }}>
            <Stack align="center" gap="lg">
                <canvas
                    ref={canvasRef}
                    width={canvasWidth}
                    height={canvasHeight}
                    style={{ border: '1px solid #ced4da', backgroundColor: '#fff', borderRadius: '8px' }}
                />
                
                <Box style={{ width: '100%', maxWidth: canvasWidth, marginTop: '10px' }}>
                    <Text size="sm" ta="center" mb="xs">
                        Preview Frame: {currentDisplayFrame + 1} / {totalAnimationFrames}
                    </Text>
                    <Slider
                        value={currentDisplayFrame}
                        onChange={handleSliderChange}
                        min={0}
                        max={totalAnimationFrames > 0 ? totalAnimationFrames - 1 : 0}
                        step={1}
                        marks={[
                            { value: 0, label: 'Start' },
                            { value: totalAnimationFrames > 0 ? totalAnimationFrames - 1 : 0, label: 'End' },
                        ]}
                        color="blue"
                    />
                    <Group justify="center" mt="md">
                        <Button
                            onClick={() => {
                                if (isPlaying) {
                                    setIsPlaying(false);
                                } else {
                                    // If at end, restart from beginning
                                    if (currentDisplayFrame >= totalAnimationFrames - 1) {
                                        setCurrentDisplayFrame(0);
                                    }
                                    setIsPlaying(true);
                                }
                            }}
                            size="md"
                            radius="md"
                            color={isPlaying ? 'red' : 'green'}
                        >
                            {isPlaying ? 'Pause' : 'Play'}
                        </Button>
                    </Group>
                </Box>

                <Group justify="center" mt="md">
                    <Button
                        onClick={generateVideo}
                        disabled={isLoadingFFmpeg || status.includes('Capturing') || status.includes('Encoding') || status.includes('Clearing')}
                        size="lg"
                        radius="md"
                        leftSection={isLoadingFFmpeg ? <Loader size="sm" color="white" /> : null}
                    >
                        {isLoadingFFmpeg ? 'Loading FFmpeg...' : 'Generate Video'}
                    </Button>
                </Group>
                
                <Stack gap="xs" style={{ width: '100%' }}>
                    <Text size="md" fw={500}>Status: <Text component="span" fw={700}>{status}</Text></Text>
                    {loadingMessage && (isLoadingFFmpeg || status.includes('Loading FFmpeg')) && (
                        <Text size="sm" color="dimmed">FFmpeg Log: {loadingMessage}</Text>
                    )}
                    {(progress > 0 && progress < 100) && (
                        <Progress value={progress} size="lg" radius="xl" color="green" />
                    )}
                </Stack>

                <Modal
                    opened={showVideoModal && !!videoUrl}
                    onClose={() => setShowVideoModal(false)}
                    title={"Video ready!"}
                    centered
                    size="lg"
                >
                    <Stack align="center" gap="md" style={{ width: '100%' }}>
                        <Box style={{ maxWidth: canvasWidth, width: '100%' }}>
                            <video src={videoUrl ?? undefined} controls style={{ width: '100%', height: 'auto', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }} />
                        </Box>
                        <Button component="a" href={videoUrl ?? undefined} download="canvas_animation.mp4" size="md" radius="md" color="teal">
                            Download Video
                        </Button>
                    </Stack>
                </Modal>
            </Stack>
        </Paper>
    );
};

export default CanvasFFmpegRecorder;
