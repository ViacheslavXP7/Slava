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

import { audioContext } from './utils';
import AudioRecordingWorklet from './worklets/audio-processing';
import VolMeterWorklet from './worklets/vol-meter';

import { createWorketFromSrc } from './audioworklet-registry';
import { EventEmitter } from 'eventemitter3';

function arrayBufferToBase64(buffer: ArrayBuffer) {
  var binary = '';
  var bytes = new Uint8Array(buffer);
  var len = bytes.byteLength;
  for (var i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// Определяем события и их типы аргументов для AudioRecorder как функции
type AudioRecorderEvents = {
  data: [base64: string];
  volume: [level: number];
};

export class AudioRecorder {
  stream: MediaStream | undefined;
  audioContext: AudioContext | undefined;
  source: MediaStreamAudioSourceNode | undefined;
  recording: boolean = false;
  recordingWorklet: AudioWorkletNode | undefined;
  vuWorklet: AudioWorkletNode | undefined;

  private emitter = new EventEmitter<AudioRecorderEvents>();
  private starting: Promise<void> | null = null;

  constructor(public sampleRate = 16000) {}

  public on<K extends keyof AudioRecorderEvents>(
    event: K,
    listener: (...args: AudioRecorderEvents[K]) => void,
  ): this {
    this.emitter.on(event, listener);
    return this;
  }

  public off<K extends keyof AudioRecorderEvents>(
    event: K,
    listener: (...args: AudioRecorderEvents[K]) => void,
  ): this {
    this.emitter.off(event, listener);
    return this;
  }

  async start() {
    if (this.starting) {
      return this.starting;
    }
    if (this.recording) {
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Could not request user media');
    }

    this.starting = new Promise(async (resolve, reject) => {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Use system default sample rate to ensure compatibility with MediaStream
        this.audioContext = await audioContext({
          id: 'audio-in',
        });

        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }

        this.source = this.audioContext.createMediaStreamSource(this.stream);

        const workletName = 'audio-recorder-worklet';
        const src = createWorketFromSrc(workletName, AudioRecordingWorklet);

        await this.audioContext.audioWorklet.addModule(src);
        this.recordingWorklet = new AudioWorkletNode(
          this.audioContext,
          workletName,
          {
            processorOptions: {
              speechSampleRate: this.sampleRate,
            },
          }
        );

        this.recordingWorklet.port.onmessage = async (ev: MessageEvent) => {
          // Worklet processes recording floats and messages converted buffer
          const arrayBuffer = ev.data.data.int16arrayBuffer;

          if (arrayBuffer) {
            const arrayBufferString = arrayBufferToBase64(arrayBuffer);
            this.emitter.emit('data', arrayBufferString);
          }
        };
        this.source.connect(this.recordingWorklet);

        // vu meter worklet
        const vuWorkletName = 'vu-meter';
        await this.audioContext.audioWorklet.addModule(
          createWorketFromSrc(vuWorkletName, VolMeterWorklet),
        );
        this.vuWorklet = new AudioWorkletNode(this.audioContext, vuWorkletName);
        this.vuWorklet.port.onmessage = (ev: MessageEvent) => {
          this.emitter.emit('volume', ev.data.volume);
        };

        this.source.connect(this.vuWorklet);
        this.recording = true;
        resolve();
      } catch (err) {
        // On failure, stop to clean up resources, so we can try starting again.
        this.stop();
        reject(err);
      } finally {
        this.starting = null;
      }
    });
    await this.starting;
  }

  stop() {
    // It is plausible that stop would be called before start completes,
    // such as if the Websocket immediately hangs up
    const handleStop = () => {
      this.source?.disconnect();
      this.stream?.getTracks().forEach(track => track.stop());
      this.stream = undefined;
      this.source = undefined;
      this.recordingWorklet?.port.close();
      this.recordingWorklet?.disconnect();
      this.vuWorklet?.port.close();
      this.vuWorklet?.disconnect();
      this.recordingWorklet = undefined;
      this.vuWorklet = undefined;
      this.recording = false;
      // Do not close the shared audio context, just release our reference.
      this.audioContext = undefined;
    };
    if (this.starting) {
      this.starting.then(handleStop, handleStop); // Ensure stop is called regardless of promise outcome
      return;
    }
    handleStop();
  }
}