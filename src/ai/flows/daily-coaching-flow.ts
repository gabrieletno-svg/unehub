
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
}

const prompt = ai.definePrompt({
  name: 'dailyCoachingPrompt',
  model: 'googleai/gemini-2.5-flash',
  input: {schema: DailyCoachingInputSchema},
  output: {schema: DailyCoachingOutputSchema},
  prompt: `You are a motivational coach. Your task is to provide a single, powerful, and concise motivational quote from a famous and successful entrepreneur (e.g., Steve Jobs, Bill Gates, Elon Musk, Oprah Winfrey).

The quote MUST be in the following language: {{{languageMap[language]}}}.

VERY IMPORTANT: The quote must NOT contain any religious concepts, words, or themes. Focus strictly on entrepreneurship, success, innovation, and perseverance.

Generate one quote now.`,
}, {
    custom: {
        languageMap
    }
});

const dailyCoachingFlow = ai.defineFlow(
  {
    name: 'dailyCoachingFlow',
    inputSchema: DailyCoachingInputSchema,
    outputSchema: DailyCoachingOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    return output!;
  }
);
