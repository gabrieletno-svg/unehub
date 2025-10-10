
import type {NextConfig} from 'next';

// Use an IIFE to validate environment variables and export the config.
// This ensures the validation runs once at build time in a contained scope,
// preventing server restart loops.
const nextConfig: NextConfig = (() => {
  // Validate critical server-side environment variables.
  if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) {
    console.warn(
      '\n## Atenção: Chaves de API do LiveKit não configuradas. ##\n' +
      'A funcionalidade de videoconferência não irá funcionar.\n' +
      'Para corrigir, defina as variáveis de ambiente LIVEKIT_API_KEY e LIVEKIT_API_SECRET.\n'
    );
  }
  if (!process.env.GEMINI_API_KEY) {
      console.warn(
      '\n## Atenção: Chave de API do Gemini não configurada. ##\n' +
      'As funcionalidades de IA generativa não irão funcionar.\n' +
      'Para corrigir, defina a variável de ambiente GEMINI_API_KEY.\n'
    );
  }

  // Return the actual Next.js config object.
  return {
    typescript: {
      ignoreBuildErrors: true,
    },
    eslint: {
      ignoreDuringBuilds: true,
    },
    images: {
      unoptimized: true,
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'placehold.co',
          port: '',
          pathname: '/**',
        },
        {
          protocol: 'https',
          hostname: 'images.unsplash.com',
          port: '',
          pathname: '/**',
        },
        {
          protocol: 'https',
          hostname: 'picsum.photos',
          port: '',
          pathname: '/**',
        },
      ],
    },
    env: {
      NEXT_PUBLIC_LIVEKIT_URL: 'wss://unehub-o3guuxrr.livekit.cloud',
      LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY,
      LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaSyDWugKlkr9O9OjiuN3rAajJGMhp399_4u8',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'studio-4756361283-9cf8c.firebaseapp.com',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'studio-4756361283-9cf8c',
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'studio-4756361283-9cf8c.appspot.com',
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '796467256305',
      NEXT_PUBLIC_FIREBASE_APP_ID: '1:796467256305:web:e187c13525a68b12b7c250',
      NEXT_PUBLIC_FIREBASE_DATABASE_URL: 'https://studio-4756361283-9cf8c-default-rtdb.firebaseio.com',
      NEXT_PUBLIC_FUNCTIONS_EMULATOR_URL: process.env.NEXT_PUBLIC_FUNCTIONS_EMULATOR_URL,
      NEXT_PUBLIC_FUNCTIONS_BASE_URL: process.env.NEXT_PUBLIC_FUNCTIONS_BASE_URL,
    },
  };
})();

export default nextConfig;
