
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import ClientLayout from './client-layout';
import '@livekit/components-styles';
import { Providers } from '@/components/providers';
import { PubNubProvider } from '@/context/pubnub-context';
import { AuthProvider } from '@/context/auth-context';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Une Hub',
  description: 'Sua plataforma de produtividade Une.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={inter.variable}>
      <body className="font-body antialiased">
        <Providers>
            <PubNubProvider>
                <ClientLayout>{children}</ClientLayout>
            </PubNubProvider>
        </Providers>
        <Toaster />
      </body>
    </html>
  );
}
