'use server';

/**
 * @fileOverview Generates a summary from meeting transcript text and audio.
 *
 * - summarizeTranscriptAndAudio - A function that takes a transcript and audio and returns a summary.
 * - SummarizeTranscriptAndAudioInput - The input type for the function.
 * - SummarizeTranscriptAndAudioOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeTranscriptAndAudioInputSchema = z.object({
  transcript: z.string().describe('The transcript of the meeting to be summarized.'),
  audioDataUri: z
    .string()
    .describe(
      "A recording of the meeting, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type SummarizeTranscriptAndAudioInput = z.infer<typeof SummarizeTranscriptAndAudioInputSchema>;

const SummarizeTranscriptAndAudioOutputSchema = z.object({
  summary: z.string().describe('The generated summary of the meeting.'),
});
export type SummarizeTranscriptAndAudioOutput = z.infer<typeof SummarizeTranscriptAndAudioOutputSchema>;

export async function summarizeTranscriptAndAudio(input: SummarizeTranscriptAndAudioInput): Promise<SummarizeTranscriptAndAudioOutput> {
  return summarizeTranscriptAndAudioFlow(input);
}

const prompt = ai.definePrompt({
  name: 'summarizeTranscriptAndAudioPrompt',
  input: {schema: SummarizeTranscriptAndAudioInputSchema},
  output: {schema: SummarizeTranscriptAndAudioOutputSchema},
  prompt: `You are an expert in summarizing meetings. Given the transcript of a meeting and its audio recording, provide a concise summary of the key points, decisions, and action items. The audio provides additional context that might be missing from the raw text.

Transcript:
{{{transcript}}}

Audio:
{{media url=audioDataUri}}

Summary:`,
});

const summarizeTranscriptAndAudioFlow = ai.defineFlow(
  {
    name: 'summarizeTranscriptAndAudioFlow',
    inputSchema: SummarizeTranscriptAndAudioInputSchema,
    outputSchema: SummarizeTranscriptAndAudioOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
