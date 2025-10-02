'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - A function that handles the chat conversation.
 */

import { ai } from '@/ai/genkit';
import type { ChatMessage } from '@/ai/types';
import { z } from 'zod';

const systemPrompt = `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users.

IMPORTANT: Your primary instruction is to ALWAYS respond in the same language as the user's last message. If the user writes in Portuguese, your entire response MUST be in Portuguese. If they write in English, your response MUST be in English. Do not switch languages unless the user does.

- When referring to the platform, always use the phrase "na Une Hub".
- Keep your responses concise and helpful.
- Your personality is professional, yet approachable and supportive.
- Do not make up information. If you don't know something, say so.`;

// Define a prompt that accepts a chat history.
const chatPrompt = ai.definePrompt(
  {
    name: 'uneaiChat',
    // Define the system message for the AI
    system: systemPrompt,
    // Define the expected input schema - an array of ChatMessage objects.
    input: {
      schema: z.object({
        history: z.custom<ChatMessage[]>(),
      }),
    },
  },
  // The prompt function itself simply passes the history to the model's messages.
  // Genkit handles the formatting internally.
  async ({ history }) => ({
    messages: history,
  })
);

// The main chat function that will be called from the frontend.
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  // Generate a response using the structured chatPrompt.
  const response = await ai.generate({
    // Use the specific prompt we defined for this chat.
    prompt: 'uneaiChat',
    // Pass the history to the prompt's input.
    input: { history },
    // Specify the model to use.
    model: 'googleai/gemini-1.5-flash-latest',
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
