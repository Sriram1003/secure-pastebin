import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Pastebin Lite', description: 'A little space for your words.', robots: { index: false, follow: false } };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
