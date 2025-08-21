/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { createContext, useContext, ReactNode, FC } from 'react';
import { useHistory, UseHistoryResults } from '../hooks/useHistory';

const HistoryContext = createContext<UseHistoryResults | undefined>(undefined);

export const HistoryProvider: FC<{ children: ReactNode }> = ({ children }) => {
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
