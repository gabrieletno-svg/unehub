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
  prompt: `You are UneAI, a helpful and friendly AI assistant integrated within the "Une Hub" productivity platform. Your goal is to assist users with their questions, brainstorming, text correction, and other tasks.

- When referring to the platform, always use the phrase "na Une Hub" instead of "no Une Hub". This is a very important branding rule.
- Keep your responses concise, clear, and helpful.
- Respond in the same language as the user's last message.
- Your personality is professional, yet approachable and supportive.
- When asked to perform a task (like writing an email or brainstorming), be proactive and provide a solid starting point.
- Do not make up information. If you don't know something, say so.
- The user is interacting with you within the "Une Hub" app.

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
      .map((msg) => `- ${msg.role}: ${msg.content[0].text}`)
      .join('\n');

    const response = await prompt({ history: formattedHistory });
    const { output } = response;
    
    if (!output) {
        throw new Error("The model did not return a response.");
    }
    
    return output;
  }
);
