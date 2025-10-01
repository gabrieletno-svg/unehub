'use server';

import { z } from 'genkit';

// Defines the structure for a single message in the chat history
export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'model', 'system']),
  content: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
