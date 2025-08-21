

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Content,
  GenerateContentResponse,
  LiveServerContent,
  Modality,
  Part,
} from '@google/genai';

import BasicFace from '../basic-face/BasicFace';
import { useGenAI, useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { createSystemInstructions } from '../../../lib/prompts';
import { useAgent, useUser } from '../../../lib/state';
import Fireworks from '../Fireworks';
import { useHistoryContext } from '../../../contexts/HistoryContext';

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

  const generateImageForText = useCallback(
    async (text: string) => {
      if (!ai) {
        console.error('GenAI client not initialized.');
        return;
      }

      try {
        const extractPrompt = `From the following text, extract a single, simple, concrete noun in English that would be good for an English learner to see a picture of. Respond with only the noun in English. If no suitable noun is found, respond with "NONE".\n\nText: "${text}"`;
        const extractResponse: GenerateContentResponse =
          await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: extractPrompt,
          });
        const noun = extractResponse.text.trim();

        if (noun && noun.toUpperCase() !== 'NONE' && noun.length > 2) {
          setIsImageLoading(true);
          setImageUrl(null); // Clear previous image while loading new one

          const imagePrompt = `A clear, simple, photorealistic image of a single "${noun}". Educational style, like a flashcard for learning English, on a clean white background.`;
          const imageResponse = await ai.models.generateImages({
            model: 'imagen-3.0-generate-002',
            prompt: imagePrompt,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '1:1',
            },
          });

          if (
            imageResponse.generatedImages &&
            imageResponse.generatedImages.length > 0
          ) {
            const base64ImageBytes =
              imageResponse.generatedImages[0].image.imageBytes;
            const url = `data:image/jpeg;base64,${base64ImageBytes}`;
            setImageUrl(url);
          } else {
            setImageUrl(null);
          }
        } else {
          // No noun mentioned, clear the image
          setImageUrl(null);
        }
      } catch (error) {
        console.error('Error generating image:', error);
        setImageUrl(null);
      } finally {
        setIsImageLoading(false);
      }
    },
    [ai],
  );

  useEffect(() => {
    if (!isHistoryLoaded) return; // Wait for history to load

    setConfig({
      history: history, // Pass conversation history
      connectionIdleTimeout: 720, // Keep connection alive for 12 minutes
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: current.voice },
        },
      },
      systemInstruction: {
        parts: [
          {
            text: createSystemInstructions(current, user),
          },
        ],
      },
    });
  }, [setConfig, user, current, history, isHistoryLoaded]); // Add history dependencies

  useEffect(() => {
    const beginSession = async () => {
      // Don't send initial message if there's history
      if (!connected || history.length > 0) return;
      client.send(
        {
          text: 'Починай розмову.',
        },
        true,
      );
    };
    beginSession();
  }, [client, connected, history]); // Add history dependency

  useEffect(() => {
    const handleContent = (content: LiveServerContent) => {
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
      if (bingoTimeoutRef.current) clearTimeout(bingoTimeoutRef.current);

      // Handle transcribed user turn
      if ('userTurnSummary' in content && content.userTurnSummary) {
        const userTextPart = (content.userTurnSummary as Content).parts?.find(
          p => 'text' in p,
        ) as Part | undefined;
        if (userTextPart && 'text' in userTextPart && userTextPart.text.trim()) {
          const turn: Content = {
            role: 'user',
            parts: [{ text: userTextPart.text }],
          };
          addToHistory(turn);
        }
      }

      // Handle model turn
      if ('modelTurn' in content && content.modelTurn) {
        const modelTextPart = content.modelTurn.parts?.find(
          p => 'text' in p,
        ) as Part | undefined;

        if (
          modelTextPart &&
          'text' in modelTextPart &&
          modelTextPart.text.trim()
        ) {
          const turn: Content = {
            role: 'model',
            parts: [{ text: modelTextPart.text }],
          };
          addToHistory(turn);

          let text = modelTextPart.text;
          let feedback: 'correct' | 'incorrect' | 'none' = 'none';

          if (text.startsWith('[INCORRECT]')) {
            feedback = 'incorrect';
            text = text.replace('[INCORRECT]', '').trim();
            setIncorrectStreak(prev => prev + 1);
          } else {
            setIncorrectStreak(0);
            if (text.startsWith('[BINGO]')) {
              feedback = 'correct';
              text = text.replace('[BINGO]', '').trim();
              setShowBingo(true);
              bingoTimeoutRef.current = window.setTimeout(() => {
                setShowBingo(false);
                bingoTimeoutRef.current = null;
              }, 4000); // 4s for animation
            } else if (text.startsWith('[CORRECT]')) {
              feedback = 'correct';
              text = text.replace('[CORRECT]', '').trim();
            }
          }

          setPronunciationFeedback(feedback);

          if (feedback !== 'none') {
            feedbackTimeoutRef.current = window.setTimeout(() => {
              setPronunciationFeedback('none');
              feedbackTimeoutRef.current = null;
            }, 3000); // Glow for 3 seconds
          }

          if (feedback === 'correct') {
            setImageUrl(null);
          } else {
            generateImageForText(text);
          }
        }
      } else if (!('userTurnSummary' in content)) {
        // No text in this message (neither user nor model), so no noun is being discussed. Clear image.
        setIncorrectStreak(0);
        setImageUrl(null);
        setPronunciationFeedback('none');
        setShowBingo(false);
      }
    };

    client.on('content', handleContent);

    return () => {
      client.off('content', handleContent);
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
      if (bingoTimeoutRef.current) {
        clearTimeout(bingoTimeoutRef.current);
      }
    };
  }, [client, generateImageForText, addToHistory]); // Add addToHistory dependency

  // Determine if we should show the dish image/loader or the avatar
  const showDish = isImageLoading || imageUrl;

  return (
    <div className="keynote-companion">
      {showBingo && <Fireworks />}
      {showDish ? (
        <div className="dish-image-container">
          {isImageLoading && <div className="dish-image-loader"></div>}
          {imageUrl && !isImageLoading && (
            <img
              src={imageUrl}
              alt="An educational flashcard-style image of an object."
              className="dish-image"
            />
          )}
        </div>
      ) : (
        <div className="avatar-area">
          <BasicFace
            color={current.bodyColor}
            pronunciationFeedback={pronunciationFeedback}
            isActive={connected}
            showErrorState={incorrectStreak >= 4}
          />
          {showBingo && (
            <div className="bingo-indicator-side">
              <span className="bingo-text">BINGO</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default memo(KeynoteCompanion);