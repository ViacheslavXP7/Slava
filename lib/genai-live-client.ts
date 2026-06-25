/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import {
  Content,
  GoogleGenAI,
  LiveCallbacks,
  LiveClientToolResponse,
  LiveConnectConfig,
  LiveServerContent,
  LiveServerMessage,
  LiveServerToolCall,
  LiveServerToolCallCancellation,
  Part,
  Session,
} from '@google/genai';
import { EventEmitter } from 'eventemitter3';
import { DEFAULT_LIVE_API_MODEL } from './constants';
import { difference } from 'lodash';
import { base64ToArrayBuffer } from './utils';

/**
 * Represents a single log entry in the system.
 */
export interface StreamingLog {
  count?: number;
  data?: unknown;
  date: Date;
  message: string | object;
  type: string;
}

/**
 * Event types that can be emitted by the MultimodalLiveClient.
 */
export type LiveClientEventTypes = {
  audio: [data: ArrayBuffer];
  close: [event: CloseEvent];
  content: [data: LiveServerContent];
  error: [e: ErrorEvent];
  interrupted: [];
  log: [log: StreamingLog];
  open: [];
  setupcomplete: [];
  toolcall: [toolCall: LiveServerToolCall];
  toolcallcancellation: [
    toolcallCancellation: LiveServerToolCallCancellation
  ];
  turncomplete: [];
};

export class GenAILiveClient {
  public readonly model: string = DEFAULT_LIVE_API_MODEL;

  protected readonly client: GoogleGenAI;
  protected sessionPromise: Promise<Session> | null = null;

  private emitter = new EventEmitter<LiveClientEventTypes>();
  private _status: 'connected' | 'disconnected' | 'connecting' = 'disconnected';
  public get status() {
    return this._status;
  }

  constructor(apiKey: string, model?: string) {
    if (model) this.model = model;

    this.client = new GoogleGenAI({
      apiKey: apiKey,
    });
  }

  public on<K extends keyof LiveClientEventTypes>(
    event: K,
    listener: (...args: LiveClientEventTypes[K]) => void,
  ): this {
    this.emitter.on(event, listener);
    return this;
  }

  public off<K extends keyof LiveClientEventTypes>(
    event: K,
    listener: (...args: LiveClientEventTypes[K]) => void,
  ): this {
    this.emitter.off(event, listener);
    return this;
  }

  public async connect(
    config: LiveConnectConfig & {
      connectionIdleTimeout?: number;
      history?: Content[];
    },
  ): Promise<boolean> {
    if (this._status === 'connected' || this._status === 'connecting') {
      return false;
    }

    this._status = 'connecting';
    const callbacks: LiveCallbacks = {
      onopen: this.onOpen.bind(this),
      onmessage: this.onMessage.bind(this),
      onerror: this.onError.bind(this),
      onclose: this.onClose.bind(this),
    };

    const { connectionIdleTimeout, history, ...restConfig } = config;

    try {
      this.sessionPromise = this.client.live.connect({
        model: this.model,
        config: restConfig,
        ...(history && { history }),
        ...(connectionIdleTimeout && { connectionIdleTimeout }),
        callbacks,
      });
      // Wait for the connection to be established or fail
      await this.sessionPromise;
    } catch (e) {
      console.error('Error connecting to GenAI Live:', e);
      this._status = 'disconnected';
      this.sessionPromise = null;
      const errorEvent =
        e instanceof ErrorEvent
          ? e
          : new ErrorEvent('connection_error', {
              error: e,
              message: (e as Error).message || 'Failed to connect',
            });
      this.emitter.emit('error', errorEvent);
      return false;
    }

    return true;
  }

  public disconnect() {
    if (this.sessionPromise) {
      this.sessionPromise.then(session => {
        session.close();
      }).catch(() => {});
      this.sessionPromise = null;
    }
    this._status = 'disconnected';
    return true;
  }

  public send(parts: Part | Part[], turnComplete: boolean = true) {
    if (!this.sessionPromise || this._status === 'disconnected') {
      console.warn('Attempted to send message while disconnected');
      return;
    }
    this.sessionPromise.then(session => {
      session.sendClientContent({ turns: parts, turnComplete });
      this.log(`client.send`, parts);
    }).catch(e => {
      this.emitter.emit('error', new ErrorEvent('send_error', { message: e.message }));
    });
  }

  public sendRealtimeInput(chunks: Array<{ mimeType: string; data: string }>) {
    if (!this.sessionPromise || this._status === 'disconnected') {
      return;
    }
    this.sessionPromise.then(session => {
      chunks.forEach(chunk => {
        if (chunk.mimeType.includes('audio')) {
          session.sendRealtimeInput({ audio: chunk });
        } else if (chunk.mimeType.includes('image') || chunk.mimeType.includes('video')) {
          session.sendRealtimeInput({ video: chunk });
        } else {
          session.sendRealtimeInput({ media: chunk });
        }
      });
    }).catch(e => {
      console.error('Error sending realtime input:', e);
    });

    let hasAudio = false;
    let hasVideo = false;
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      if (ch.mimeType.includes('audio')) hasAudio = true;
      if (ch.mimeType.includes('image')) hasVideo = true;
      if (hasAudio && hasVideo) break;
    }

    let message = 'unknown';
    if (hasAudio && hasVideo) message = 'audio + video';
    else if (hasAudio) message = 'audio';
    else if (hasVideo) message = 'video';
    this.log(`client.realtimeInput`, message);
  }

  public sendToolResponse(toolResponse: LiveClientToolResponse) {
    if (!this.sessionPromise || this._status === 'disconnected') {
      return;
    }
    this.sessionPromise.then(session => {
      if (toolResponse.functionResponses && toolResponse.functionResponses.length) {
        session.sendToolResponse({
          functionResponses: toolResponse.functionResponses!,
        });
      }
    }).catch(e => {
      console.error('Error sending tool response:', e);
    });

    this.log(`client.toolResponse`, { toolResponse });
  }

  protected onMessage(message: LiveServerMessage) {
    try {
      if (message.setupComplete) {
        this.emitter.emit('setupcomplete');
        return;
      }
      if (message.toolCall) {
        this.log('server.toolCall', message);
        this.emitter.emit('toolcall', message.toolCall);
        return;
      }
      if (message.toolCallCancellation) {
        this.log('receive.toolCallCancellation', message);
        this.emitter.emit(
          'toolcallcancellation',
          message.toolCallCancellation,
        );
        return;
      }

      if (message.serverContent) {
        const { serverContent } = message;
        if ('interrupted' in serverContent) {
          this.log('receive.serverContent', 'interrupted');
          this.emitter.emit('interrupted');
          return;
        }
        if ('turnComplete' in serverContent) {
          this.log('server.send', 'turnComplete');
          this.emitter.emit('turncomplete');
        }

        let hasEmittedContent = false;
        if (
          'userTurnSummary' in serverContent &&
          serverContent.userTurnSummary &&
          (serverContent.userTurnSummary as Content).parts?.length > 0
        ) {
          const content = {
            userTurnSummary: serverContent.userTurnSummary,
          } as LiveServerContent;
          this.emitter.emit('content', content);
          this.log(`server.content (user turn)`, content);
          hasEmittedContent = true;
        }

        if (serverContent.modelTurn) {
          let parts: Part[] = serverContent.modelTurn.parts || [];
          const audioParts = parts.filter(p =>
            p.inlineData?.mimeType?.startsWith('audio/pcm'),
          );
          const otherParts = difference(parts, audioParts);

          audioParts.forEach(p => {
            const b64 = p.inlineData?.data;
            if (b64) {
              const data = base64ToArrayBuffer(b64);
              this.emitter.emit('audio', data);
              this.log(`server.audio`, `buffer (${data.byteLength})`);
            }
          });

          if (otherParts.length > 0) {
            const content: LiveServerContent = {
              modelTurn: { parts: otherParts },
            };
            this.emitter.emit('content', content);
            this.log(`server.content (model turn)`, content);
            hasEmittedContent = true;
          }
        }
      }
    } catch (e) {
      console.error('Error processing server message:', e);
    }
  }

  protected onError(e: ErrorEvent) {
    this._status = 'disconnected';
    this.sessionPromise = null;
    const message = `GenAI Live Error: ${e.message || 'Unknown network error'}`;
    this.log(`server.error`, message);
    this.emitter.emit('error', e);
  }

  protected onOpen() {
    this._status = 'connected';
    this.log('server.open', 'Connection established');
    this.emitter.emit('open');
  }

  protected onClose(e: CloseEvent) {
    this._status = 'disconnected';
    this.sessionPromise = null;
    let reason = e.reason || '';
    this.log(
      `server.close`,
      `disconnected ${reason ? `with reason: ${reason}` : `(code: ${e.code}, wasClean: ${e.wasClean})`}`
    );
    this.emitter.emit('close', e);
  }

  protected log(type: string, message: string | object) {
    this.emitter.emit('log', {
      type,
      message,
      date: new Date(),
    });
  }
}
