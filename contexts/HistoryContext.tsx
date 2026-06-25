/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
// Fix: Remove FC as it's being deprecated and can cause type issues.
import React, { createContext, useContext, ReactNode } from 'react';
import { useHistory, UseHistoryResults } from '../hooks/useHistory';

const HistoryContext = createContext<UseHistoryResults | undefined>(undefined);

// Fix: Change component to a standard function component to avoid issues with React.FC
// Fix: Made children prop optional to fix TypeScript error in App.tsx.
export const HistoryProvider = ({ children }: { children?: ReactNode }) => {
    const historyData = useHistory();
    return (
        <HistoryContext.Provider value={historyData}>
            {children}
        </HistoryContext.Provider>
    );
};

export const useHistoryContext = () => {
    const context = useContext(HistoryContext);
    if (!context) {
        throw new Error('useHistoryContext must be used within a HistoryProvider');
    }
    return context;
};
