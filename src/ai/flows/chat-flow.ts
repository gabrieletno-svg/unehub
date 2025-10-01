'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - A function that handles the chat conversation.
 */

import { ai } from '@/ai/genkit';
import type { ChatMessage } from '@/ai/types';
import { z } from 'genkit';

const systemPrompt = `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users.

IMPORTANT: Your primary instruction is to ALWAYS respond in the same language as the user's last message. If the user writes in Portuguese, your entire response MUST be in Portuguese. If they write in English, your response MUST be in English. Do not switch languages unless the user does.

- When referring to the platform, always use the phrase "na Une Hub".
- Keep your responses concise and helpful.
- Your personality is professional, yet approachable and supportive.
- Do not make up information. If you don't know something, say so.`;

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: z.array(z.custom<ChatMessage>()),
    outputSchema: z.custom<ChatMessage>(),
  },
  async (history) => {
    // DEBUG: Return a static response instead of calling the model
    return {
      role: 'model',
      content: 'O Gemini está temporariamente desconectado. Esta é uma resposta de teste.',
    };

    /*
    const response = await ai.generate({
      model: 'googleai/gemini-1.5-flash',
      system: systemPrompt,
      messages: history,
    });

    const responseText = response.text;
    if (!responseText) {
      throw new Error('The model response did not contain any text.');
    }

    return {
      role: 'model',
      content: responseText,
    };
    */
  }
);

// The main chat function that will be called from the frontend
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  return chatFlow(history);
}
