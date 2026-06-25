
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { create } from 'zustand';
import { Agent, Shane, INTERLOCUTOR_VOICE } from './presets/agents';

/**
 * UI State
 */
type UIState = {
  showAgentEdit: boolean;
  setShowAgentEdit: (show: boolean) => void;
  showUserConfig: boolean;
  setShowUserConfig: (show: boolean) => void;
};

export const useUI = create<UIState>(set => ({
  showAgentEdit: false,
  setShowAgentEdit: show => set({ showAgentEdit: show }),
  showUserConfig: false,
  setShowUserConfig: show => set({ showUserConfig: show }),
}));

/**
 * User
 */
export type User = {
  name?: string;
  info?: string;
  setInfo: (info: string) => void;
};

export const useUser = create<User>(set => ({
  name: 'Любий друже', // Default user name
  info: '',
  setInfo: info => set({ info }),
}));

/**
 * Agents
 */

const getInitialAgent = (): Agent => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const savedAgentName = localStorage.getItem('agentName');
    const savedAgentColor = localStorage.getItem('agentColor');
    const savedAgentVoice = localStorage.getItem('agentVoice');

    return {
      ...Shane, // Start with default Shane properties
      ...(savedAgentName && { name: savedAgentName }),
      ...(savedAgentColor && { bodyColor: savedAgentColor }),
      ...(savedAgentVoice && { voice: savedAgentVoice as INTERLOCUTOR_VOICE }),
    };
  }
  return Shane; // Return default if localStorage is not available
};

type AgentState = {
  current: Agent;
  setName: (name: string) => void;
  setBodyColor: (color: string) => void;
  setVoice: (voice: INTERLOCUTOR_VOICE) => void;
};

export const useAgent = create<AgentState>(set => ({
  current: getInitialAgent(),
  setName: name => {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem('agentName', name);
    }
    set(state => ({ current: { ...state.current, name } }));
  },
  setBodyColor: color => {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem('agentColor', color);
    }
    set(state => ({ current: { ...state.current, bodyColor: color } }));
  },
  setVoice: voice => {
    if (typeof window !== 'undefined' && window.localStorage) {
       localStorage.setItem('agentVoice', voice);
    }
    set(state => ({ current: { ...state.current, voice } }));
  },
}));
