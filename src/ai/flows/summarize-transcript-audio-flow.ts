'use server';

/**
 * @fileOverview Generates a summary from meeting audio.
 *
 * - summarizeTranscriptAndAudio - A function that takes audio and returns a summary.
 * - SummarizeTranscriptAndAudioInput - The input type for the function.
 * - SummarizeTranscriptAndAudioOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeTranscriptAndAudioInputSchema = z.object({
  transcript: z.string().describe('The transcript of the meeting chat to be summarized. This provides context but the audio is the main source.'),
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
  prompt: `You are an expert in summarizing meetings. Your task is to process a meeting's audio recording, which may contain multiple languages.

First, accurately transcribe the entire meeting from the audio. Then, using the full transcription, generate a concise summary that includes key points, decisions, and action items.

The provided chat transcript can be used for additional context, but the audio recording is the primary source of truth.

Chat Transcript (for context):
{{{transcript}}}

Audio Recording (primary source):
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
