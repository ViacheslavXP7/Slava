/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import cn from 'classnames';
import {
  Content,
  GenerateContentResponse,
  LiveServerContent,
  Modality,
} from '@google/genai';

import BasicFace from '../basic-face/BasicFace';
import { useGenAI, useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { createSystemInstructions } from '../../../lib/prompts';
import { useAgent, useUser } from '../../../lib/state';
import Fireworks from '../Fireworks';
import { useHistoryContext } from '../../../contexts/HistoryContext';

/**
 * KeynoteCompanion component handles the main interaction logic between the user and the AI agent.
 * It manages session configuration, history, and visual feedback including image generation.
 */
function KeynoteCompanion() {
  const { client, connected, setConfig } = useLiveAPIContext();
  const user = useUser();
  const { current } = useAgent();
  const { history, loadHistory, addToHistory, isHistoryLoaded } =
    useHistoryContext();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isImageLoading, setIsImageLoading] = useState(false);
  const [pronunciationFeedback, setPronunciationFeedback] = useState<
    'correct' | 'incorrect' | 'none'
  >('none');
  const [showBingo, setShowBingo] = useState(false);
  const [incorrectStreak, setIncorrectStreak] = useState(0);
  const feedbackTimeoutRef = useRef<number | null>(null);
  const bingoTimeoutRef = useRef<number | null>(null);

  const { ai } = useGenAI();

  // Load history on mount
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  /**
   * Generates an image based on the text provided, identifying a noun and using the image generation model.
   */
  const generateImageForText = useCallback(
    async (text: string) => {
      if (!ai) {
        console.error('GenAI client not initialized.');
        return;
      }

      try {
        const extractPrompt = `From the following text, extract a single, simple, concrete noun in Hungarian or Ukrainian that is being discussed or taught to a Hungarian learner, and translate it to English. Respond with only that noun in English. If no suitable noun is found, respond with "NONE".\n\nText: "${text}"`;
        // Use gemini-3-flash-preview for text extraction task
        const extractResponse: GenerateContentResponse =
          await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: extractPrompt,
          });
        const noun = extractResponse.text.trim();

        if (noun && noun.toUpperCase() !== 'NONE') {
          setIsImageLoading(true);
          // Use gemini-2.5-flash-image for image generation
          const imageResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: `A simple, clear, friendly illustration of ${noun} for a Hungarian learning app, isolated on white background.`,
          });

          const parts = imageResponse.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (part.inlineData) {
              setImageUrl(`data:image/png;base64,${part.inlineData.data}`);
              break;
            }
          }
        }
      } catch (err) {
        console.error('Error generating image:', err);
      } finally {
        setIsImageLoading(false);
      }
    },
    [ai]
  );

  // Update session configuration when agent, user, or history changes
  useEffect(() => {
    if (isHistoryLoaded) {
      setConfig({
        systemInstruction: createSystemInstructions(current, user),
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: current.voice } },
        },
        history: history,
      });
    }
  }, [current, user, setConfig, history, isHistoryLoaded]);

  // Handle incoming content from the Live API
  useEffect(() => {
    const onContent = (content: LiveServerContent) => {
      if (content.modelTurn) {
        const textParts = content.modelTurn.parts
          .filter(p => 'text' in p)
          .map(p => (p as { text: string }).text);
        
        const fullText = textParts.join(' ');

        if (fullText) {
          addToHistory({ role: 'model', parts: [{ text: fullText }] });
          
          if (fullText.includes('[CORRECT]')) {
            setPronunciationFeedback('correct');
            setIncorrectStreak(0);
          } else if (fullText.includes('[INCORRECT]')) {
            setPronunciationFeedback('incorrect');
            setIncorrectStreak(prev => prev + 1);
          } else if (fullText.includes('[BINGO]')) {
            setPronunciationFeedback('correct');
            setShowBingo(true);
            if (bingoTimeoutRef.current) window.clearTimeout(bingoTimeoutRef.current);
            bingoTimeoutRef.current = window.setTimeout(() => setShowBingo(false), 5000);
          }

          if (feedbackTimeoutRef.current) window.clearTimeout(feedbackTimeoutRef.current);
          feedbackTimeoutRef.current = window.setTimeout(() => setPronunciationFeedback('none'), 3000);

          // Trigger image generation for keywords related to new words
          if (fullText.toLowerCase().includes('слово') || fullText.toLowerCase().includes('word')) {
            generateImageForText(fullText);
          }
        }
      }
    };

    client.on('content', onContent);
    return () => {
      client.off('content', onContent);
    };
  }, [client, addToHistory, generateImageForText]);

  return (
    <div className="keynote-companion">
      <div className="main-stage">
        <BasicFace
          color={current.bodyColor}
          pronunciationFeedback={pronunciationFeedback}
          isActive={connected}
          showErrorState={incorrectStreak >= 3}
        />
        
        {imageUrl && (
          <div className={cn('visual-aid-container', { loading: isImageLoading })}>
            <div className="image-frame">
              <img src={imageUrl} alt="Visual representation of the word" />
              <button 
                className="close-image-btn" 
                onClick={() => setImageUrl(null)}
                aria-label="Clear image"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {showBingo && <Fireworks />}
    </div>
  );
}

export default memo(KeynoteCompanion);
