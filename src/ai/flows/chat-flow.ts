'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - A function that handles the chat conversation.
 * - ChatMessage - The type for a single chat message.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

// Defines the structure for a single message in the chat history
export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.array(z.object({ text: z.string() })),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

// Defines the schema for the chat flow's input
const ChatInputSchema = z.array(ChatMessageSchema);

// Defines the schema for the chat flow's output
const ChatOutputSchema = ChatMessageSchema;

// The main chat function that will be called from the frontend
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  return chatFlow(history);
}

const chatPrompt = ai.definePrompt({
  name: 'chatPrompt',
  input: { schema: ChatInputSchema },
  output: { schema: ChatOutputSchema },
  prompt: `You are UneAI, a helpful and friendly AI assistant. Your goal is to assist users with their questions, brainstorming, text correction, and other tasks. Keep your responses concise and helpful.`,
});

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: ChatInputSchema,
    outputSchema: ChatOutputSchema,
  },
  async (history) => {
    const response = await chatPrompt(history);
    const { output } = response;
    
    if (!output) {
        throw new Error("The model did not return a response.");
    }
    
    return output;
  }
);
