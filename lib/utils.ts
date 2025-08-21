/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
/**
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

type GetAudioContextOptions = AudioContextOptions & {
  id?: string;
};

const map: Map<string, AudioContext> = new Map();

export const audioContext: (
  options?: GetAudioContextOptions
) => Promise<AudioContext> = (() => {
  const didInteractPromise = new Promise<void>(res => {
    const resolveOnce = () => {
      window.removeEventListener('pointerdown', resolveOnce);
      window.removeEventListener('keydown', resolveOnce);
      res();
    };
    window.addEventListener('pointerdown', resolveOnce, { once: true });
    window.addEventListener('keydown', resolveOnce, { once: true });
  });

  return async (options?: GetAudioContextOptions): Promise<AudioContext> => {
    const createCtx = (opts?: AudioContextOptions): AudioContext => {
      if (options?.id && map.has(options.id)) {
        const existingCtx = map.get(options.id);
        // Check if context exists and is not closed
        if (existingCtx && existingCtx.state !== 'closed') {
          return existingCtx;
        }
      }
      const newCtx = new AudioContext(opts);
      if (options?.id) {
        map.set(options.id, newCtx);
      }
      return newCtx;
    };

    try {
      // Attempt to play a silent audio to potentially unlock AudioContext
      // This is often required by browsers before audio can play programmatically.
      const a = new Audio();
      a.src =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      await a.play();
      return createCtx(options); // Try creating context immediately
    } catch (e) {
      console.warn('Initial AudioContext unlock via play() failed, awaiting user interaction:', e);
      await didInteractPromise; // Wait for user interaction
      try {
        return createCtx(options); // Try creating context again
      } catch (e2) {
        console.error('Failed to create AudioContext even after user interaction:', e2);
        throw e2; // Re-throw the error to be caught by the caller
      }
    }
  };
})();

export function base64ToArrayBuffer(base64: string) {
  var binaryString = atob(base64);
  var bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}