import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OtelAI Dashboard',
  description: 'AI-Native Hospitality Operating System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body className="bg-light text-dark">
        {children}
      </body>
    </html>
  );
}
