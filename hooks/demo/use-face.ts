/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

// This file is no longer used as the canvas-based face has been replaced by an image avatar.
// The logic for blinking and mouth movement is not applicable anymore.
// Content has been removed to prevent confusion.
export default function useFace() {
  return { eyeScale: 1, mouthScale: 0 };
}

export type FaceResults = {
  eyesScale: number;
  mouthScale: number;
};
