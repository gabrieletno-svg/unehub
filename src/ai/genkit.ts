import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';
import getConfig from 'next/config';

const { serverRuntimeConfig } = getConfig();


export const ai = genkit({
  plugins: [googleAI({
    apiKey: serverRuntimeConfig.GEMINI_API_KEY,
  })],
  model: 'googleai/gemini-2.5-flash',
});
