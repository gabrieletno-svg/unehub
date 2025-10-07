'use server';

import { z } from 'genkit';

// Defines the structure for a single message in the chat history
export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'model', 'system']),
  // The content is an array of parts. For text-only, it's an array with one object.
  content: z.array(z.object({ text: z.string() })),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
