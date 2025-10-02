import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';

// Retrieve the API key from environment variables.
const geminiApiKey = process.env.GEMINI_API_KEY;

// Throw a clear error if the API key is not configured.
// This prevents runtime errors and provides a clear setup instruction.
if (!geminiApiKey) {
  console.warn(
    '\n## Atenção: A chave de API da Gemini não está configurada. ##\n' +
    'As funcionalidades de IA generativa não irão funcionar.\n' +
    'Para corrigir, defina a variável de ambiente GEMINI_API_KEY.\n'
  );
}

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: geminiApiKey,
    }),
  ],
});
