'use server';

/**
 * @fileOverview Attempts to recreate the CSS styling of elements from a given URL using generative AI.
 *
 * - recreateStyles - A function that takes a URL and attempts to recreate the CSS styling.
 * - StyleRecreationInput - The input type for the recreateStyles function.
 * - StyleRecreationOutput - The return type for the recreateStyles function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const StyleRecreationInputSchema = z.object({
  url: z.string().describe('The URL of the page to recreate styles from.'),
});
export type StyleRecreationInput = z.infer<typeof StyleRecreationInputSchema>;

const StyleRecreationOutputSchema = z.object({
  css: z.string().describe('The recreated CSS styles.'),
});
export type StyleRecreationOutput = z.infer<typeof StyleRecreationOutputSchema>;

export async function recreateStyles(input: StyleRecreationInput): Promise<StyleRecreationOutput> {
  return styleRecreationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'styleRecreationPrompt',
  input: {schema: StyleRecreationInputSchema},
  output: {schema: StyleRecreationOutputSchema},
  prompt: `You are an expert CSS stylist. Given the URL of a website, recreate the CSS styles used on that website.

URL: {{{url}}}

CSS Styles:`,
});

const styleRecreationFlow = ai.defineFlow(
  {
    name: 'styleRecreationFlow',
    inputSchema: StyleRecreationInputSchema,
    outputSchema: StyleRecreationOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
