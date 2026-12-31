import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'FlowCraft AI Studio — Hybrid AI Flowchart Maker',
  description:
    'Professional hybrid flowchart studio combining indentation-based Mini-DSL, ELK.js collision-free auto-layout, true auto-fit ISO shapes, and Gemini 3.5 Flash-Lite multimodal AI.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased overflow-hidden bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
