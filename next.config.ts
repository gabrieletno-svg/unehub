
import type {NextConfig} from 'next';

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
    NEXT_PUBLIC_FIREBASE_APP_ID: '1:796467256305:web:e187c13525a68b12b7c250'
  },
};

export default nextConfig;
