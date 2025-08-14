import type { KeyFrame } from './App';

/**
 * Interpolates between keyframes for a given frame index.
 * @param keyframes Array of keyframes (must be sorted by frame).
 * @param frameIndex The frame to interpolate for.
 * @returns The interpolated value.
 */
export function interpolateKeyframes(keyframes: KeyFrame[], frameIndex: number): number {
    if (!keyframes || keyframes.length === 0) return 0;
    if (frameIndex <= keyframes[0].frame) return keyframes[0].value;
    if (frameIndex >= keyframes[keyframes.length - 1].frame) return keyframes[keyframes.length - 1].value;
    for (let i = 0; i < keyframes.length - 1; i++) {
        const kfA = keyframes[i];
        const kfB = keyframes[i + 1];
        if (frameIndex >= kfA.frame && frameIndex <= kfB.frame) {
            const t = (frameIndex - kfA.frame) / (kfB.frame - kfA.frame);
            return kfA.value + t * (kfB.value - kfA.value);
        }
    }
    return keyframes[0].value;
}

// COLORS
export const colors = {
    keyframeDefault: '#dee2e6',
    keyframeActive: '#ffd43b',
}