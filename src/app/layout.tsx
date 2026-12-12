import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import './globals.css'

// Eucalyptus & Linen: Playfair Display for the wordmark and headings, Inter for everything else.
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['600'], variable: '--font-playfair', display: 'swap' })
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata: Metadata = {
  title: 'Perfirma',
  description: 'SOX data governance on the company’s own sources of truth'
}

export default function RootLayout ({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${playfair.variable} ${inter.variable}`}><body>{children}</body></html>
}
