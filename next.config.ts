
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
  publicRuntimeConfig: {
    firebaseConfig: {
      projectId: 'studio-4756361283-9cf8c',
      appId: '1:796467256305:web:e187c13525a68b12b7c250',
      apiKey: 'AIzaSyDWugKlkr9O9OjiuN3rAajJGMhp399_4u8',
      authDomain: 'studio-4756361283-9cf8c.firebaseapp.com',
      measurementId: '',
      messagingSenderId: '796467256305',
    },
  },
  serverRuntimeConfig: {
    // Will only be available on the server side
    livekitApiKey: 'APItfc5J58Adyhg',
    livekitApiSecret: 'OOTK1s4pFu40L3WjbAdKIAuiXqDNa1rI3Zr80ESVsmC',
    GEMINI_API_KEY: 'AIzaSyDWL079V-9JmDT0Z_T-31bX-Ww01lL47pI',
  },
  env: {
    NEXT_PUBLIC_LIVEKIT_URL: 'wss://unehub-o3guuxrr.livekit.cloud',
  },
};

export default nextConfig;
