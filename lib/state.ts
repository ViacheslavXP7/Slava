
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { create } from 'zustand';
import { Agent, Shane } from './presets/agents';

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

export const useAgent = create<{
  current: Agent;
}>(() => ({
  current: Shane, // Default and only agent
}));
