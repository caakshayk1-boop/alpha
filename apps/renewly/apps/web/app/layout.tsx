import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Renewly — a little ahead of life',
  description: 'Insurance, passports, subscriptions, warranties. One calm place for the dates that matter. Renewly development preview.'
};
export default function RootLayout({ children }: {children: React.ReactNode}) {
  return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;
}
