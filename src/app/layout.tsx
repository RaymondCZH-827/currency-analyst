import type { Metadata } from 'next';
import { Archivo, IBM_Plex_Mono } from 'next/font/google';
import Header from '@/components/Header';
import Providers from '@/components/Providers';
import './globals.css';

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-archivo',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-mono',
});

export const metadata: Metadata = {
  title: 'CurrencyAnalyst — MYR exchange board, converter & trends',
  description:
    'Malaysian ringgit buy/sell exchange-rate board with a MYR converter, daily reference-rate charts and trend indicators.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${plexMono.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink">
        <Providers>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
