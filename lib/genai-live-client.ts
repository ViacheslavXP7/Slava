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
 * Used for tracking and displaying system events, messages, and errors.
 */
export interface StreamingLog {
  // Optional count for repeated log entries
  count?: number;
  // Optional additional data associated with the log
  data?: unknown;
  // Timestamp of when the log was created
  date: Date;
  // The log message content
  message: string | object;
  // The type/category of the log entry
  type: string;
}

/**
 * Event types that can be emitted by the MultimodalLiveClient.
 * Each event corresponds to a specific message from GenAI or client state change.
 */
export type LiveClientEventTypes = {
  // Emitted when audio data is received
  audio: [data: ArrayBuffer];
  // Emitted when the connection closes
  close: [event: CloseEvent];
  // Emitted when content is received from the server
  content: [data: LiveServerContent];
  // Emitted when an error occurs
  error: [e: ErrorEvent];
  // Emitted when the server interrupts the current generation
  interrupted: [];
  // Emitted for logging events
  log: [log: StreamingLog];
  // Emitted when the connection opens
  open: [];
  // Emitted when the initial setup is complete
  setupcomplete: [];
  // Emitted when a tool call is received
  toolcall: [toolCall: LiveServerToolCall];
  // Emitted when a tool call is cancelled
  toolcallcancellation: [
    toolcallCancellation: LiveServerToolCallCancellation
  ];
  // Emitted when the current turn is complete
  turncomplete: [];
};

export class GenAILiveClient {
  public readonly model: string = DEFAULT_LIVE_API_MODEL;

  protected readonly client: GoogleGenAI;
  protected session?: Session;

  private emitter = new EventEmitter<LiveClientEventTypes>();
  private _status: 'connected' | 'disconnected' | 'connecting' = 'disconnected';
  public get status() {
    return this._status;
  }

  /**
   * Creates a new GenAILiveClient instance.
   * @param apiKey - API key for authentication with Google GenAI
   * @param model - Optional model name to override the default model
   */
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
      this.session = await this.client.live.connect({
        model: this.model,
        config: restConfig,
        ...(history && { history }),
        ...(connectionIdleTimeout && { connectionIdleTimeout }),
        callbacks,
      });
    } catch (e) {
      console.error('Error connecting to GenAI Live:', e);
      this._status = 'disconnected';
      this.session = undefined;
      const errorEvent =
        e instanceof ErrorEvent
          ? e
          : new ErrorEvent('connection_error', {
              error: e,
              message: (e as Error).message,
            });
      this.emitter.emit('error', errorEvent);
      return false; // Явно возвращаем false при ошибке
    }

    return true;
  }

  public disconnect() {
    // Calling close() will trigger the `onclose` event handler,
    // which will then update the state and perform cleanup.
    this.session?.close();
    return true;
  }

  public send(parts: Part | Part[], turnComplete: boolean = true) {
    if (this._status !== 'connected' || !this.session) {
      this.emitter.emit('error', new ErrorEvent('send_error', { message: 'Client is not connected' }));
      return;
    }
    this.session.sendClientContent({ turns: parts, turnComplete });
    this.log(`client.send`, parts);
  }

  public sendRealtimeInput(chunks: Array<{ mimeType: string; data: string }>) {
    if (this._status !== 'connected' || !this.session) {
      this.emitter.emit('error', new ErrorEvent('realtime_input_error', { message: 'Client is not connected' }));
      return;
    }
    chunks.forEach(chunk => {
      this.session!.sendRealtimeInput({ media: chunk });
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
    if (this._status !== 'connected' || !this.session) {
      this.emitter.emit('error', new ErrorEvent('tool_response_error', { message: 'Client is not connected' }) );
      return;
    }
    if (
      toolResponse.functionResponses &&
      toolResponse.functionResponses.length
    ) {
      this.session.sendToolResponse({
        functionResponses: toolResponse.functionResponses!,
      });
    }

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
        // Handle transcribed user utterance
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

        // Handle model response, which may include audio
        if (serverContent.modelTurn) {
          let parts: Part[] = serverContent.modelTurn.parts || [];
          const audioParts = parts.filter(p =>
            p.inlineData?.mimeType?.startsWith('audio/pcm'),
          );
          const otherParts = difference(parts, audioParts);

          // Emit audio separately
          audioParts.forEach(p => {
            const b64 = p.inlineData?.data;
            if (b64) {
              const data = base64ToArrayBuffer(b64);
              this.emitter.emit('audio', data);
              this.log(`server.audio`, `buffer (${data.byteLength})`);
            }
          });

          // If there are non-audio parts, emit them as content
          if (otherParts.length > 0) {
            const content: LiveServerContent = {
              modelTurn: { parts: otherParts },
            };
            this.emitter.emit('content', content);
            this.log(`server.content (model turn)`, content);
            hasEmittedContent = true;
          }
        }

        if (!hasEmittedContent) {
          // This can happen if a serverContent message only contains 'turnComplete'
          // or a model turn with only audio, which is fine.
          // Let's avoid logging 'unmatched message' unless it's truly unexpected.
          const isExpectedEmpty =
            'turnComplete' in serverContent ||
            (serverContent.modelTurn &&
              serverContent.modelTurn.parts?.every(p =>
                p.inlineData?.mimeType?.startsWith('audio/pcm'),
              ));
          if (!isExpectedEmpty && !('userTurnSummary' in serverContent)) {
            console.log('received unmatched or empty message', message);
          }
        }
      }
    } catch (e) {
      console.error('Error processing server message:', e);
      const errorEvent =
        e instanceof ErrorEvent
          ? e
          : new ErrorEvent('message_processing_error', {
              error: e,
              message: (e as Error).message,
            });
      this.emitter.emit('error', errorEvent);
    }
  }

  protected onError(e: ErrorEvent) {
    if (this._status !== 'disconnected') {
        this._status = 'disconnected';
        console.error('error:', e);

        const message = `GenAI Live Error: ${e.message}`;
        this.log(`server.${e.type || 'error'}`, message);
        this.emitter.emit('error', e);
    }
     this.session = undefined; 
  }

  protected onOpen() {
    this._status = 'connected';
    this.log('server.open', 'Connection established');
    this.emitter.emit('open');
  }

  protected onClose(e: CloseEvent) {
    if (this._status !== 'disconnected') { 
        this._status = 'disconnected';
        let reason = e.reason || '';
        if (reason.toLowerCase().includes('error')) {
          const prelude = 'ERROR]';
          const preludeIndex = reason.indexOf(prelude);
          if (preludeIndex > 0) {
            reason = reason.slice(preludeIndex + prelude.length + 1, Infinity);
          }
        }

        this.log(
          `server.${e.type}`,
          `disconnected ${reason ? `with reason: ${reason}` : `(code: ${e.code}, wasClean: ${e.wasClean})`}`
        );
        this.emitter.emit('close', e);
    }
    this.session = undefined; 
  }

  /**
   * Internal method to emit a log event.
   * @param type - Log type
   * @param message - Log message
   */
  protected log(type: string, message: string | object) {
    this.emitter.emit('log', {
      type,
      message,
      date: new Date(),
    });
  }
}