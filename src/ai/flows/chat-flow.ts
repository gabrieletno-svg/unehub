'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - A function that handles the chat conversation.
 */

import { ai } from '@/ai/genkit';
import type { ChatMessage } from '@/ai/types';
import { z } from 'zod';
import { googleAI } from '@genkit-ai/google-genai';

const systemPrompt = `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users.

IMPORTANT: Your primary instruction is to ALWAYS respond in the same language as the user's last message. If the user writes in Portuguese, your entire response MUST be in Portuguese. If they write in English, your response MUST be in English. Do not switch languages unless the user does.

- When referring to the platform, always use the phrase "na Une Hub".
- Keep your responses concise and helpful.
- Your personality is professional, yet approachable and supportive.
- Do not make up information. If you don't know something, say so.`;

// The main chat function that will be called from the frontend.
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  // Generate a response using the model directly.
  const response = await ai.generate({
    // Specify the model to use.
    model: googleAI('gemini-1.5-flash'),
    // Define the system message for the AI
    system: systemPrompt,
    // Pass the history to the model.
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
