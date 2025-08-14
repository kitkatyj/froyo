import React from 'react';
import { ActionIcon, Collapse, ColorInput, Grid, Group, NumberInput, Paper, Stack, Text } from '@mantine/core';
import { Draggable } from '@hello-pangea/dnd';
import type { Shape } from '../App';
import { useDisclosure, type UseListStateHandlers } from '@mantine/hooks';
import { IconChevronDown } from '@tabler/icons-react';
import { interpolateKeyframes, colors } from '../utils';

interface TimelineDraggableProps {
  shape: Shape;
  idx: number;
  totalFrames: number;
  scene: Shape[];
  sceneHandlers: UseListStateHandlers<Shape>;
  timelineContainerRef: React.RefObject<HTMLDivElement | null>;
  currentDisplayFrame: number;
  selectedKeyframes: { shapeId: string; property: 'x' | 'y'; keyframeIndex: number }[];
  selectedKeyframeHandlers: UseListStateHandlers<{ shapeId: string; property: 'x' | 'y'; keyframeIndex: number }>;
}

const TimelineDraggable: React.FC<TimelineDraggableProps> = ({
  shape,
  idx,
  totalFrames,
  scene,
  sceneHandlers,
  // timelineContainerRef,
  currentDisplayFrame,
  selectedKeyframes,
  selectedKeyframeHandlers,
}) => {
  const barRef = React.useRef<HTMLDivElement | null>(null);
  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  const [opened, { toggle }] = useDisclosure(false);

  const handleDrag = (type: 'start' | 'end', e: React.MouseEvent) => {
    e.preventDefault();
    if (!barRef.current) return;
    const containerRect = barRef.current.getBoundingClientRect();

    const onMove = (moveEvent: MouseEvent) => {
      const x = moveEvent.clientX - containerRect.left;
      const percent = clamp(x / containerRect.width, 0, 1);
      const frame = Math.round(percent * totalFrames);
      let newValue;
      if (type === 'start') {
        newValue = clamp(frame, 0, scene[idx].end - 1);
      } else {
        newValue = clamp(frame, scene[idx].start + 1, totalFrames);
      }
      sceneHandlers.setItemProp(idx, type, newValue);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const leftPercent = (shape.start / totalFrames) * 100;
  const widthPercent = ((shape.end - shape.start) / totalFrames) * 100;

  return (
    <Draggable key={shape.id} draggableId={shape.id} index={idx}>
      {(dragProvided, dragSnapshot) => (
        <Paper
          ref={dragProvided.innerRef}
          {...dragProvided.draggableProps}
          shadow={dragSnapshot.isDragging ? 'md' : 'xs'}
          bg={dragSnapshot.isDragging ? 'blue.0' : 'white'}
          radius={0}
          p="xs"
          style={{
            ...dragProvided.draggableProps.style,
          }}
        >
          <Grid>
            <Grid.Col span={3} {...dragProvided.dragHandleProps} style={{ cursor: 'grab' }}>
                <Group>
                    <ActionIcon onClick={toggle}><IconChevronDown/></ActionIcon>
                    <Text fw={500}>{shape.id}</Text>
                    <Text size="sm" c="dimmed">{shape.type}</Text>
                </Group>
            </Grid.Col>
            <Grid.Col
              bg="dark.0"
              span={9}
              style={{ position: 'relative' }}
              ref={barRef}
            >
              <Paper
                p={0}
                style={{
                  position: 'absolute',
                  left: `${leftPercent}%`,
                  width: `${widthPercent}%`,
                  height: 32,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: dragSnapshot.isDragging ? '#228be6' : 'white',
                  transition: 'background 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  zIndex: 1,
                }}
              >
                {/* Left handle */}
                <div
                  style={{
                    width: 8,
                    height: 32,
                    cursor: 'ew-resize',
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    zIndex: 2,
                    background: '#868e96',
                    borderRadius: '4px 0 0 4px',
                  }}
                  onMouseDown={e => handleDrag('start', e)}
                />
                {/* Right handle */}
                <div
                  style={{
                    width: 8,
                    height: 32,
                    cursor: 'ew-resize',
                    position: 'absolute',
                    right: 0,
                    top: 0,
                    zIndex: 2,
                    background: '#868e96',
                    borderRadius: '0 4px 4px 0',
                  }}
                  onMouseDown={e => handleDrag('end', e)}
                />
              </Paper>
            </Grid.Col>
          </Grid>
          <Collapse in={opened}> {/* Shape properties */}
            <Stack gap={0}>
              <Grid> {/* Color */}
                <Grid.Col span={3}>
                  <ColorInput value={scene[idx].color} label='Color' onChange={(value) => sceneHandlers.setItemProp(idx, 'color', value)} /> {/* Shape.color */}
                </Grid.Col>
                <Grid.Col span={9} bg='dark.1' style={{ position: 'relative' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: `${leftPercent}%`,
                      width: `${widthPercent}%`,
                      height: '100%',
                      top: 0,
                      background: '#999',
                      display: 'flex',
                      alignItems: 'center',
                      zIndex: 2,
                    }}
                  >
                    
                  </div>
                </Grid.Col>
              </Grid>

              <Grid> {/* Position X */}
                <Grid.Col span={3}>
                  <NumberInput
                    value={interpolateKeyframes(scene[idx].x, currentDisplayFrame)}
                    label='X Position'
                    onChange={val => {
                      if (typeof val !== 'number' || isNaN(val)) return;
                      const keyframes = shape.x;
                      const kfIdx = keyframes.findIndex(kf => kf.frame === currentDisplayFrame);
                      let newKeyframes;
                      if (kfIdx !== -1) {
                        // Update existing keyframe
                        newKeyframes = keyframes.map((kf, i) =>
                          i === kfIdx ? { ...kf, value: val } : kf
                        );
                      } else {
                        // Insert new keyframe at currentDisplayFrame
                        newKeyframes = [...keyframes, { frame: currentDisplayFrame, value: val }];
                        newKeyframes.sort((a, b) => a.frame - b.frame);
                      }
                      sceneHandlers.setItemProp(idx, 'x', newKeyframes);
                    }}
                  />
                </Grid.Col>
                <Grid.Col span={9} bg='dark.1' style={{ position: 'relative' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: `${leftPercent}%`,
                      width: `${widthPercent}%`,
                      height: '100%',
                      top: 0,
                      background: '#999',
                      display: 'flex',
                      alignItems: 'center',
                      zIndex: 2,
                    }}
                  >
                    
                  </div>
                  {/* Keyframes for x */}
                    {shape.x.map((kf, i) => {
                      const isSelected = selectedKeyframes.some(sel => sel.shapeId === shape.id && sel.property === 'x' && sel.keyframeIndex === i);
                      return (
                        <ActionIcon
                          key={`x-${i}`}
                          radius='lg'
                          variant="filled"
                          color={isSelected ? colors.keyframeActive : colors.keyframeDefault}
                          style={{
                            position: 'absolute',
                            top: '50%',
                            left: `${(kf.frame / totalFrames) * 100}%`,
                            transform: 'translateX(-50%) translateY(-50%)',
                            zIndex: 3,
                            cursor: 'ew-resize',
                          }}
                          title={`X keyframe: frame ${kf.frame}, value ${kf.value}`}
                          onMouseDown={e => {
                            e.stopPropagation();
                            // Selection logic (unchanged)
                            const shift = e.shiftKey;
                            const keyframeObj = { shapeId: shape.id, property: 'x' as const, keyframeIndex: i };
                            if (isSelected) {
                              // Deselect
                              selectedKeyframeHandlers.filter(sel => !(sel.shapeId === shape.id && sel.property === 'x' && sel.keyframeIndex === i));
                              return;
                            } else {
                              if (shift) {
                                selectedKeyframeHandlers.append(keyframeObj);
                              } else {
                                selectedKeyframeHandlers.setState([keyframeObj]);
                              }
                            }
                            // Drag logic
                            const bar = barRef.current;
                            if (!bar) return;
                            const barRect = bar.getBoundingClientRect();
                            const startX = e.clientX;
                            // Always include the keyframe being mouse-downed in the drag group
                            let dragSelection = selectedKeyframes.filter(sel => sel.shapeId === shape.id && sel.property === 'x');
                            if (!dragSelection.some(sel => sel.keyframeIndex === i)) {
                              dragSelection = [...dragSelection, { shapeId: shape.id, property: 'x', keyframeIndex: i }];
                            }
                            const indices = dragSelection.map(sel => sel.keyframeIndex);
                            const initialFrames = indices.map(idx2 => shape.x[idx2]?.frame ?? 0);
                            const onMove = (moveEvent: MouseEvent) => {
                              const deltaPx = moveEvent.clientX - startX;
                              const frameDelta = Math.round((deltaPx / barRect.width) * totalFrames);
                              // Update all selected keyframes
                              sceneHandlers.setItemProp(idx, 'x', shape.x.map((kf2, idx2) => {
                                const selIdx = indices.indexOf(idx2);
                                if (selIdx !== -1) {
                                  let newFrame = initialFrames[selIdx] + frameDelta;
                                  newFrame = Math.max(0, Math.min(totalFrames, newFrame));
                                  return { ...kf2, frame: newFrame };
                                }
                                return kf2;
                              }).sort((a, b) => a.frame - b.frame));
                            };
                            const onUp = () => {
                              window.removeEventListener('mousemove', onMove);
                              window.removeEventListener('mouseup', onUp);
                            };
                            window.addEventListener('mousemove', onMove);
                            window.addEventListener('mouseup', onUp);
                          }}
                        />
                      );
                    })}
                </Grid.Col>
              </Grid>

              <Grid> {/* Position Y */}
                <Grid.Col span={3}>
                  <NumberInput
                    value={interpolateKeyframes(scene[idx].y, currentDisplayFrame)}
                    label='Y Position'
                    onChange={val => {
                      if (typeof val !== 'number' || isNaN(val)) return;
                      const keyframes = shape.y;
                      const kfIdx = keyframes.findIndex(kf => kf.frame === currentDisplayFrame);
                      let newKeyframes;
                      if (kfIdx !== -1) {
                        // Update existing keyframe
                        newKeyframes = keyframes.map((kf, i) =>
                          i === kfIdx ? { ...kf, value: val } : kf
                        );
                      } else {
                        // Insert new keyframe at currentDisplayFrame
                        newKeyframes = [...keyframes, { frame: currentDisplayFrame, value: val }];
                        newKeyframes.sort((a, b) => a.frame - b.frame);
                      }
                      sceneHandlers.setItemProp(idx, 'y', newKeyframes);
                    }}
                  />
                </Grid.Col>
                <Grid.Col span={9} bg='dark.1' style={{ position: 'relative' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: `${leftPercent}%`,
                      width: `${widthPercent}%`,
                      height: '100%',
                      top: 0,
                      background: '#999',
                      display: 'flex',
                      alignItems: 'center',
                      zIndex: 2,
                    }}
                  >
                  </div>
                  {/* Keyframes for y */}
                    {shape.y.map((kf, i) => {
                      const isSelected = selectedKeyframes.some(sel => sel.shapeId === shape.id && sel.property === 'y' && sel.keyframeIndex === i);
                      return (
                        <ActionIcon
                          key={`y-${i}`}
                          variant="filled"
                          radius='lg'
                          color={isSelected ? colors.keyframeActive : colors.keyframeDefault}
                          style={{
                            position: 'absolute',
                            top: '50%',
                            left: `${(kf.frame / totalFrames) * 100}%`,
                            transform: 'translateX(-50%) translateY(-50%)',
                            zIndex: 3,
                            cursor: 'ew-resize',
                          }}
                          title={`Y keyframe: frame ${kf.frame}, value ${kf.value}`}
                          onMouseDown={e => {
                            e.stopPropagation();
                            // Selection logic (unchanged)
                            const shift = e.shiftKey;
                            const keyframeObj = { shapeId: shape.id, property: 'y' as const, keyframeIndex: i };
                            if (isSelected) {
                              // Deselect
                              selectedKeyframeHandlers.filter(sel => !(sel.shapeId === shape.id && sel.property === 'y' && sel.keyframeIndex === i));
                              return;
                            } else {
                              if (shift) {
                                selectedKeyframeHandlers.append(keyframeObj);
                              } else {
                                selectedKeyframeHandlers.setState([keyframeObj]);
                              }
                            }
                            // Drag logic
                            const bar = barRef.current;
                            if (!bar) return;
                            const barRect = bar.getBoundingClientRect();
                            const startX = e.clientX;
                            // Always include the keyframe being mouse-downed in the drag group
                            let dragSelection = selectedKeyframes.filter(sel => sel.shapeId === shape.id && sel.property === 'y');
                            if (!dragSelection.some(sel => sel.keyframeIndex === i)) {
                              dragSelection = [...dragSelection, { shapeId: shape.id, property: 'y', keyframeIndex: i }];
                            }
                            const indices = dragSelection.map(sel => sel.keyframeIndex);
                            const initialFrames = indices.map(idx2 => shape.y[idx2]?.frame ?? 0);
                            const onMove = (moveEvent: MouseEvent) => {
                              const deltaPx = moveEvent.clientX - startX;
                              const frameDelta = Math.round((deltaPx / barRect.width) * totalFrames);
                              // Update all selected keyframes
                              sceneHandlers.setItemProp(idx, 'y', shape.y.map((kf2, idx2) => {
                                const selIdx = indices.indexOf(idx2);
                                if (selIdx !== -1) {
                                  let newFrame = initialFrames[selIdx] + frameDelta;
                                  newFrame = Math.max(0, Math.min(totalFrames, newFrame));
                                  return { ...kf2, frame: newFrame };
                                }
                                return kf2;
                              }).sort((a, b) => a.frame - b.frame));
                            };
                            const onUp = () => {
                              window.removeEventListener('mousemove', onMove);
                              window.removeEventListener('mouseup', onUp);
                            };
                            window.addEventListener('mousemove', onMove);
                            window.addEventListener('mouseup', onUp);
                          }}
                        />
                      );
                    })}
                </Grid.Col>
              </Grid>
            </Stack>
              
          </Collapse>
        </Paper>
      )}
    </Draggable>
  );
};

export default TimelineDraggable;
