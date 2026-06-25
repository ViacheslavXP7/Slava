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

import cn from 'classnames';

import { memo, ReactNode, useEffect, useRef, useState, FormEvent } from 'react';
import { AudioRecorder } from '../../../lib/audio-recorder';

import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { useHistoryContext } from '../../../contexts/HistoryContext';

export type ControlTrayProps = {
  children?: ReactNode;
};

function ControlTray({ children }: ControlTrayProps) {
  const [audioRecorder] = useState(() => new AudioRecorder());
  const [muted, setMuted] = useState(false);
  const [micError, setMicError] = useState(false);
  const [textInput, setTextInput] = useState('');
  const connectButtonRef = useRef<HTMLButtonElement>(null);

  const { client, connected, connect, disconnect } = useLiveAPIContext();
  const { addToHistory } = useHistoryContext();

  useEffect(() => {
    if (!connected) {
      if (connectButtonRef.current) {
        connectButtonRef.current.focus();
      }
      setMicError(false); // Reset mic error on disconnect
    }
  }, [connected]);

  useEffect(() => {
    const onData = (base64: string) => {
      // Defensive check: only send if the client claims to be connected
      if (client.status === 'connected') {
        client.sendRealtimeInput([
          {
            mimeType: 'audio/pcm;rate=16000',
            data: base64,
          },
        ]);
      }
    };

    const manageAudioRecorder = async () => {
      if (connected && !muted && audioRecorder) {
        try {
          audioRecorder.on('data', onData);
          await audioRecorder.start();
        } catch (err) {
          console.error(
            'Не вдалося запустити аудіо-рекордер, але сеанс продовжується без мікрофона:',
            err,
          );
          setMicError(true);
        }
      } else {
        audioRecorder.stop();
        audioRecorder.off('data', onData);
      }
    };

    manageAudioRecorder();

    return () => {
      audioRecorder.off('data', onData);
    };
  }, [connected, client, muted, audioRecorder]);

  const handleConnectToggle = async () => {
    try {
      if (connected) {
        await disconnect();
      } else {
        await connect();
      }
    } catch (error) {
      console.error('Помилка під час підключення/відключення:', error);
    }
  };

  const handleSendText = (e: FormEvent) => {
    e.preventDefault();
    const trimmedText = textInput.trim();
    if (connected && trimmedText) {
      client.send({ text: trimmedText });
      addToHistory({ role: 'user', parts: [{ text: trimmedText }] });
      setTextInput('');
    }
  };

  return (
    <section className="control-tray" aria-label="Панель керування">
      <nav className="actions-nav" aria-label="Дії">
        <button
          className={cn('action-button mic-button')}
          onClick={() => setMuted(!muted)}
          disabled={micError}
          aria-pressed={!muted && !micError}
          aria-label={
            micError
              ? 'Мікрофон недоступний'
              : muted
                ? 'Увімкнути мікрофон'
                : 'Вимкнути мікрофон'
          }
        >
          {muted || micError ? (
            <span
              className="material-symbols-outlined filled"
              aria-hidden="true"
            >
              mic_off
            </span>
          ) : (
            <span
              className="material-symbols-outlined filled"
              aria-hidden="true"
            >
              mic
            </span>
          )}
        </button>

        <form className="text-input-container" onSubmit={handleSendText}>
          <input
            type="text"
            className="text-input"
            placeholder="Введіть повідомлення..."
            value={textInput}
            onChange={e => setTextInput(e.target.value)}
            disabled={!connected}
            aria-label="Введіть текстове повідомлення"
          />
          <button
            type="submit"
            className="send-button"
            disabled={!connected || !textInput.trim()}
            aria-label="Надіслати повідомлення"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              send
            </span>
          </button>
        </form>

        {children}
      </nav>

      <div className={cn('connection-container', { connected })}>
        <div className="connection-button-container">
          <button
            ref={connectButtonRef}
            className={cn('action-button connect-toggle', { connected })}
            onClick={handleConnectToggle}
            aria-pressed={connected}
            aria-label={
              connected ? 'Призупинити трансляцію' : 'Почати трансляцію'
            }
          >
            <span
              className="material-symbols-outlined filled"
              aria-hidden="true"
            >
              {connected ? 'pause' : 'play_arrow'}
            </span>
          </button>
        </div>
        <span className="text-indicator">Трансляція</span>
      </div>
    </section>
  );
}

export default memo(ControlTray);
