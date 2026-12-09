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
  title: 'CurrencyAnalyst — MYR exchange rates, charts & analysis',
  description:
    'Malaysian ringgit exchange rates synced from Bank Negara Malaysia, with interactive pair charts, the BNM OPR, and a market summary table.',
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
