
'use server';

/**
 * @fileOverview Generates a daily motivational quote from a successful entrepreneur.
 *
 * - getDailyCoaching - A function that returns a motivational quote.
 * - DailyCoachingOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DailyCoachingInputSchema = z.object({
  language: z.string().describe('The language for the quote (e.g., "BR" for Portuguese, "EN" for English, "ES" for Spanish).'),
});
export type DailyCoachingInput = z.infer<typeof DailyCoachingInputSchema>;

const DailyCoachingOutputSchema = z.object({
  quote: z.string().describe('The motivational quote from a successful entrepreneur.'),
});
export type DailyCoachingOutput = z.infer<typeof DailyCoachingOutputSchema>;

export async function getDailyCoaching(input: DailyCoachingInput): Promise<DailyCoachingOutput> {
  return dailyCoachingFlow(input);
}

const languageMap: Record<string, string> = {
  BR: 'Portuguese (Brazil)',
  EN: 'English',
  ES: 'Spanish',
};

// Define a new schema for the prompt's input, which includes the full language name
const PromptInputSchema = DailyCoachingInputSchema.extend({
  languageName: z.string(),
});

const prompt = ai.definePrompt({
  name: 'dailyCoachingPrompt',
  model: 'googleai/gemini-2.5-flash',
  input: {schema: PromptInputSchema},
  output: {schema: DailyCoachingOutputSchema},
  prompt: `You are a motivational coach. Your task is to provide a single, powerful, and concise motivational quote from a famous and successful entrepreneur (e.g., Steve Jobs, Bill Gates, Elon Musk, Oprah Winfrey).

The quote MUST be in the following language: {{{languageName}}}.

VERY IMPORTANT: The quote must NOT contain any religious concepts, words, or themes. Focus strictly on entrepreneurship, success, innovation, and perseverance.

Generate one quote now.`,
});

const dailyCoachingFlow = ai.defineFlow(
  {
    name: 'dailyCoachingFlow',
    inputSchema: DailyCoachingInputSchema,
    outputSchema: DailyCoachingOutputSchema,
  },
  async (input) => {
    // Perform the language lookup here, in TypeScript
    const languageName = languageMap[input.language] || 'English';

    // Call the prompt with the resolved language name
    const {output} = await prompt({ ...input, languageName });
    return output!;
  }
);
