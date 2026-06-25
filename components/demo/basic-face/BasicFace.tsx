/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
// Fix: Import React to resolve "Cannot find namespace 'React'" error.
import React, { useEffect, useState, useRef } from 'react';
import cn from 'classnames';

import useTilt from '../../../hooks/demo/use-tilt';
import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';

// Minimum volume level that indicates audio output is occurring
const AUDIO_OUTPUT_DETECTION_THRESHOLD = 0.01;

// Amount of delay between end of audio output and setting talking state to false
const TALKING_STATE_COOLDOWN_MS = 500;

type AgentAvatarProps = {
  /** The color for the glowing effect when talking. */
  color?: string;
  /** The pronunciation feedback to show a special glow. */
  pronunciationFeedback?: 'correct' | 'incorrect' | 'none';
  /** Whether the agent is active and animations should be running. */
  isActive?: boolean;
  /** Whether to show the agent in an error/angry state. */
  showErrorState?: boolean;
};

export default function BasicFace({
  color,
  pronunciationFeedback = 'none',
  isActive = false,
  showErrorState = false,
}: AgentAvatarProps) {
  const timeoutRef = useRef<number | undefined>(undefined);

  // Audio output volume from the Live API
  const { volume } = useLiveAPIContext();

  // Talking state based on volume
  const [isTalking, setIsTalking] = useState(false);

  // Hooks for subtle animations
  const tiltAngle = useTilt({
    maxAngle: 4,
    speed: 0.075,
    isActive: true, // Always active for a subtle idle animation
  });

  // Detect whether the agent is talking based on audio output volume
  useEffect(() => {
    if (volume > AUDIO_OUTPUT_DETECTION_THRESHOLD) {
      setIsTalking(true);
      if (timeoutRef.current !== undefined) clearTimeout(timeoutRef.current);
      // Enforce a cooldown before setting talking state to false
      timeoutRef.current = window.setTimeout(
        () => setIsTalking(false),
        TALKING_STATE_COOLDOWN_MS,
      );
    }
  }, [volume]);

  // Directly map volume to scale. CSS transitions will handle smoothing.
  const voicePulseScale = 1.0 + Math.min(volume, 1.0) * 0.2;

  return (
    <div
      className="agent-avatar-container"
      style={{
        transform: `rotate(${tiltAngle}deg)`,
      }}
      aria-label="Agent Avatar"
      role="img"
    >
      <div
        className={cn('agent-avatar', {
          talking: isTalking,
          'feedback-correct': pronunciationFeedback === 'correct',
          'feedback-incorrect': pronunciationFeedback === 'incorrect',
          'error-state': showErrorState,
        })}
        style={
          {
            '--glow-color': color || '#4285f4',
            '--voice-pulse-scale': voicePulseScale,
          } as React.CSSProperties
        }
      >
        <svg
          viewBox="-60 -60 120 120"
          className={cn('agent-svg', { active: isActive })}
        >
          <defs>
            <radialGradient id="inner-sphere-gradient">
              <stop offset="0%" stopColor="white" />
              <stop offset="40%" stopColor={color} />
              <stop offset="100%" stopColor={color} stopOpacity="0.5" />
            </radialGradient>
            <radialGradient id="error-sphere-gradient">
              <stop offset="0%" stopColor="#ff8a80" />
              <stop offset="40%" stopColor="#ff5252" />
              <stop offset="100%" stopColor="#b71c1c" stopOpacity="0.8" />
            </radialGradient>
          </defs>

          <g className="rings-group">
            <circle className="ring ring-1" r="42"></circle>
            <circle className="ring ring-2" r="48"></circle>
            <circle className="ring ring-3" r="54"></circle>
            <circle className="ring ring-4" r="60"></circle>
          </g>

          <g className="pulsating-core">
            <g className="avatar-core-group">
              <circle
                className="inner-sphere"
                r="35"
                fill={
                  showErrorState
                    ? 'url(#error-sphere-gradient)'
                    : 'url(#inner-sphere-gradient)'
                }
              />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
