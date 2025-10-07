'use server';

/**
 * @fileOverview Transcribes audio and organizes it into a structured note.
 *
 * - transcribeAndOrganizeNote - A function that takes audio and returns a structured note.
 * - TranscribeAndOrganizeNoteInput - The input type for the function.
 * - TranscribeAndOrganizeNoteOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const TranscribeAndOrganizeNoteInputSchema = z.object({
  audioDataUri: z
    .string()
    .describe(
      "A recording of the note, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type TranscribeAndOrganizeNoteInput = z.infer<typeof TranscribeAndOrganizeNoteInputSchema>;

const TranscribeAndOrganizeNoteOutputSchema = z.object({
  organizedNote: z.string().describe('The organized note generated from the audio transcription, formatted nicely with headings, bullet points, or other structures.'),
});
export type TranscribeAndOrganizeNoteOutput = z.infer<typeof TranscribeAndOrganizeNoteOutputSchema>;

export async function transcribeAndOrganizeNote(input: TranscribeAndOrganizeNoteInput): Promise<TranscribeAndOrganizeNoteOutput> {
  return transcribeAndOrganizeNoteFlow(input);
}

const prompt = ai.definePrompt({
  name: 'transcribeAndOrganizeNotePrompt',
  input: {schema: TranscribeAndOrganizeNoteInputSchema},
  output: {schema: TranscribeAndOrganizeNoteOutputSchema},
  prompt: `You are an expert note-taking assistant. Your primary task is to accurately transcribe the provided audio recording. The audio may contain multiple languages, and you must detect them automatically and transcribe them faithfully.

Once transcribed, organize the content into a clear, structured, and easy-to-read note. Use formatting like titles, headings, bullet points, and bold text to enhance readability and structure.

Audio to process:
{{media url=audioDataUri}}

Organized Note:`,
});

const transcribeAndOrganizeNoteFlow = ai.defineFlow(
  {
    name: 'transcribeAndOrganizeNoteFlow',
    inputSchema: TranscribeAndOrganizeNoteInputSchema,
    outputSchema: TranscribeAndOrganizeNoteOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
