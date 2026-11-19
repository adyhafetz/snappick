import type { Metadata } from 'next';
import './globals.css';
import { Nav } from '@/components/Nav';
import { StepFrame } from '@/components/StepFrame';

export const metadata: Metadata = {
  title: { default: 'SnapPick Dataset Lab', template: 'Dataset Lab | %s' },
  description: 'Local tool for building SnapPick’s built-in baseline model: relabel review and experiment comparison.',
  icons: { icon: '/logo.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700;900&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        <Nav />
        <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6"><StepFrame>{children}</StepFrame></main>
      </body>
    </html>
  );
}
