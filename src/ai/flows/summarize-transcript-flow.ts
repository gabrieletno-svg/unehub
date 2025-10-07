'use server';

/**
 * @fileOverview Generates a summary from a meeting transcript.
 *
 * - summarizeTranscript - A function that takes a transcript and returns a summary.
 * - SummarizeTranscriptInput - The input type for the function.
 * - SummarizeTranscriptOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeTranscriptInputSchema = z.object({
  transcript: z.string().describe('The transcript of the meeting chat to be summarized.'),
});
export type SummarizeTranscriptInput = z.infer<typeof SummarizeTranscriptInputSchema>;

const SummarizeTranscriptOutputSchema = z.object({
  summary: z.string().describe('The generated summary of the meeting.'),
});
export type SummarizeTranscriptOutput = z.infer<typeof SummarizeTranscriptOutputSchema>;

export async function summarizeTranscript(input: SummarizeTranscriptInput): Promise<SummarizeTranscriptOutput> {
  return summarizeTranscriptFlow(input);
}

const prompt = ai.definePrompt({
  name: 'summarizeTranscriptPrompt',
  input: {schema: SummarizeTranscriptInputSchema},
  output: {schema: SummarizeTranscriptOutputSchema},
  prompt: `You are an expert meeting assistant. Your task is to process a meeting's chat transcript, where participants have noted down key information.

Your goal is to generate a concise, well-structured summary. Focus on identifying and organizing:
- **Key Points:** The main ideas and topics discussed.
- **Decisions Made:** Any resolutions or agreements reached.
- **Action Items:** Specific tasks assigned to individuals or the group.

Format the output clearly using markdown (e.g., headings, bullet points).

Chat Transcript:
{{{transcript}}}

---
Structured Summary:`,
});

const summarizeTranscriptFlow = ai.defineFlow(
  {
    name: 'summarizeTranscriptFlow',
    inputSchema: SummarizeTranscriptInputSchema,
    outputSchema: SummarizeTranscriptOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
