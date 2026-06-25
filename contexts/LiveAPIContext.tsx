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

import { GoogleGenAI } from '@google/genai';
// Fix: Remove FC as it's being deprecated and can cause type issues.
import { createContext, ReactNode, useContext, useMemo } from 'react';
import { useLiveApi, UseLiveApiResults } from '../hooks/media/use-live-api';

const LiveAPIContext = createContext<UseLiveApiResults | undefined>(undefined);

export type LiveAPIProviderProps = {
  // Fix: Made children prop optional to fix TypeScript error in App.tsx.
  children?: ReactNode;
  apiKey: string;
};

// Fix: Change component to a standard function component to avoid issues with React.FC
export const LiveAPIProvider = ({
  apiKey,
  children,
}: LiveAPIProviderProps) => {
  const liveAPI = useLiveApi({ apiKey });

  return (
    <LiveAPIContext.Provider value={liveAPI}>
      {children}
    </LiveAPIContext.Provider>
  );
};

export const useLiveAPIContext = () => {
  const context = useContext(LiveAPIContext);
  if (!context) {
    throw new Error('useLiveAPIContext must be used wihin a LiveAPIProvider');
  }
  return context;
};

// GenAI (for REST API calls) Context
type GenAIContextType = {
  ai: GoogleGenAI | null;
};

const GenAIContext = createContext<GenAIContextType>({ ai: null });

// Fix: Made children prop optional to fix TypeScript error in App.tsx.
export const GenAIProvider = ({ children }: { children?: ReactNode }) => {
  const ai = useMemo(() => {
    const apiKey = process.env.API_KEY;
    if (typeof apiKey !== 'string' || apiKey === '') {
      console.error('Missing required environment variable: API_KEY');
      return null;
    }
    return new GoogleGenAI({ apiKey });
  }, []);

  const value = useMemo(() => ({ ai }), [ai]);

  return (
    <GenAIContext.Provider value={value}>{children}</GenAIContext.Provider>
  );
};

export const useGenAI = () => {
  const context = useContext(GenAIContext);
  if (context === undefined) {
    throw new Error('useGenAI must be used within a GenAIProvider');
  }
  return context;
};
