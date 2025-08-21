/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { useState, useCallback } from 'react';
import { Content } from '@google/genai';
import { supabase } from '../lib/supabase';

const getSessionId = () => {
  let sessionId = sessionStorage.getItem('chat_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('chat_session_id', sessionId);
  }
  return sessionId;
};

export const useHistory = () => {
    const [history, setHistory] = useState<Content[]>([]);
    const [isHistoryLoaded, setIsHistoryLoaded] = useState(false);

    const loadHistory = useCallback(async () => {
        if (!supabase) {
            setIsHistoryLoaded(true);
            return;
        }

        const sessionId = getSessionId();
        const { data, error } = await supabase
            .from('messages')
            .select('role, content')
            .eq('session_id', sessionId)
            .order('created_at', { ascending: true })
            .limit(50); // Limit history to avoid overly long prompts

        if (error) {
            console.error('Error fetching history from Supabase:', error);
        } else if (data) {
            const loadedHistory: Content[] = data.map(msg => ({
                role: msg.role as 'user' | 'model',
                parts: [{ text: msg.content }],
            }));
            setHistory(loadedHistory);
        }
        setIsHistoryLoaded(true);
    }, []);

    const addToHistory = useCallback(async (turn: Content) => {
        setHistory(prev => [...prev, turn]);

        if (!supabase) return;

        const textPart = turn.parts.find(p => 'text' in p) as { text: string } | undefined;
        if (!textPart || !textPart.text) return; // Do not save empty messages

        const { error } = await supabase.from('messages').insert({
            session_id: getSessionId(),
            role: turn.role,
            content: textPart.text,
        });
        if (error) {
            console.error('Error saving message to Supabase:', error);
        }
    }, []);

    return { history, loadHistory, addToHistory, isHistoryLoaded };
};

export type UseHistoryResults = ReturnType<typeof useHistory>;
