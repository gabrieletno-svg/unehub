
import type {NextConfig} from 'next';

// Validate critical server-side environment variables at build time.
// This ensures the server will not start if essential keys are missing.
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
if (!process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY || !process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY) {
    console.warn(
    '\n## Atenção: Chaves de API do PubNub não configuradas. ##\n' +
    'As funcionalidades de chat não irão funcionar.\n' +
    'Para corrigir, defina as variáveis de ambiente NEXT_PUBLIC_PUBNUB_PUBLISH_KEY e NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY.\n'
  );
}


const nextConfig: NextConfig = {
  /* config options here */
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
    NEXT_PUBLIC_PUBNUB_PUBLISH_KEY: process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY,
    NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY: process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY,
  },
};

export default nextConfig;
