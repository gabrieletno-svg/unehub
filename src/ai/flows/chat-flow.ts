'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - A function that handles the chat conversation.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { ChatMessage, ChatMessageSchema } from '@/ai/types';

// The main chat function that will be called from the frontend
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  return chatFlow(history);
}

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: z.array(ChatMessageSchema),
    outputSchema: ChatMessageSchema,
  },
  async (history) => {
    // Construct the prompt messages for the model
    const prompts = [
      {
        role: 'system' as const,
        content: [{ text: `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users.

IMPORTANT: Your primary instruction is to ALWAYS respond in the same language as the user's last message. If the user writes in Portuguese, your entire response MUST be in Portuguese. If they write in English, your response MUST be in English. Do not switch languages unless the user does.

- When referring to the platform, always use the phrase "na Une Hub".
- Keep your responses concise and helpful.
- Your personality is professional, yet approachable and supportive.
- Do not make up information. If you don't know something, say so.` }],
      },
      ...history,
    ];

    const { output } = await ai.generate({
      prompt: prompts,
    });

    if (!output) {
      throw new Error('The model did not return a response.');
    }
    
    // The output of ai.generate() is already in the ChatMessage format
    return output;
  }
);
