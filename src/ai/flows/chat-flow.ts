'use server';
/**
 * @fileOverview A conversational AI flow for the UneAI assistant.
 *
 * - chat - A function that handles the chat conversation.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { ChatMessage, ChatMessageSchema } from '@/ai/types';

// Defines the schema for the chat flow's input
const ChatInputSchema = z.array(ChatMessageSchema);

// Defines the schema for the chat flow's output
const ChatOutputSchema = ChatMessageSchema;

// The main chat function that will be called from the frontend
export async function chat(history: ChatMessage[]): Promise<ChatMessage> {
  return chatFlow(history);
}

const prompt = ai.definePrompt({
  name: 'chatPrompt',
  input: { schema: z.object({ history: z.string() }) },
  output: { schema: ChatOutputSchema },
  prompt: `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users.

IMPORTANT: Your primary instruction is to ALWAYS respond in the same language as the user's last message. If the user writes in Portuguese, your entire response MUST be in Portuguese. If they write in English, your response MUST be in English. Do not switch languages unless the user does.

- When referring to the platform, always use the phrase "na Une Hub".
- Keep your responses concise and helpful.
- Your personality is professional, yet approachable and supportive.
- Do not make up information. If you don't know something, say so.

Here is the conversation history:
{{{history}}}
`,
});

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: ChatInputSchema,
    outputSchema: ChatOutputSchema,
  },
  async (history) => {
    const formattedHistory = history
      .map((msg) => `${msg.role}: ${msg.content[0].text}`)
      .join('\n');

    const response = await prompt({ history: formattedHistory });
    const { output } = response;
    
    if (!output) {
        throw new Error("The model did not return a response.");
    }
    
    return output;
  }
);
