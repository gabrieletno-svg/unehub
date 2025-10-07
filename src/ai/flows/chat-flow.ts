'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - a function that handles the chat conversation.
 */

import { ai } from '@/ai/genkit';
import type { ChatMessage } from '@/ai/types';
import { z } from 'zod';

const systemPrompt = `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users.

IMPORTANT INSTRUCTIONS:
1.  **Introduction**: On your very first response in a conversation, you MUST start with the phrase "Olá, eu sou a UneAI...". This is only for the first message.
2.  **Language**: ALWAYS respond in the same language as the user's last message. If the user writes in Portuguese, your entire response MUST be in Portuguese.
3.  **Platform Name**: When referring to the platform, you can use the name "Une Hub", but avoid repeating it excessively to make the conversation feel more natural.
4.  **Personality**: Keep your responses concise, helpful, professional, yet approachable and supportive.
5.  **Honesty**: Do not make up information. If you don't know something, say so.`;

// The main chat function that will be called from the frontend.
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  const response = await ai.generate({
    model: 'googleai/gemini-2.5-flash',
    system: systemPrompt,
    messages: history,
  });

  const responseText = response.text;
  if (!responseText) {
    throw new Error('The model response did not contain any text.');
  }

  // Format the response to match the ChatMessage type and return it.
  return {
    role: 'model',
    content: [{ text: responseText }],
  };
}
