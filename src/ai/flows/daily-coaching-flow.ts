'use server';

/**
 * @fileOverview Generates a daily motivational quote from a successful entrepreneur.
 *
 * - getDailyCoaching - A function that returns a motivational quote.
 * - DailyCoachingOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DailyCoachingOutputSchema = z.object({
  quote: z.string().describe('The motivational quote from a successful entrepreneur.'),
});
export type DailyCoachingOutput = z.infer<typeof DailyCoachingOutputSchema>;

export async function getDailyCoaching(): Promise<DailyCoachingOutput> {
  return dailyCoachingFlow();
}

const prompt = ai.definePrompt({
  name: 'dailyCoachingPrompt',
  model: 'googleai/gemini-2.5-flash',
  output: {schema: DailyCoachingOutputSchema},
  prompt: `You are a motivational coach. Your task is to provide a single, powerful, and concise motivational quote from a famous and successful entrepreneur (e.g., Steve Jobs, Bill Gates, Elon Musk, Oprah Winfrey).

VERY IMPORTANT: The quote must NOT contain any religious concepts, words, or themes. Focus strictly on entrepreneurship, success, innovation, and perseverance.

Generate one quote now.`,
});

const dailyCoachingFlow = ai.defineFlow(
  {
    name: 'dailyCoachingFlow',
    outputSchema: DailyCoachingOutputSchema,
  },
  async () => {
    const {output} = await prompt();
    return output!;
  }
);
