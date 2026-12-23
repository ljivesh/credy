import '@/styles/globals.css';

import type { Metadata } from 'next';
import localFont from 'next/font/local';
import NextTopLoader from 'nextjs-toploader';
import { APP_DESCRIPTION, APP_NAME, APP_TITLE } from '@/config/constants';
import { env } from '@/env';
import ReactQueryProvider from '@/lib/providers/react-query';
import { ThemeProvider } from '@/lib/providers/theme-provider';
import { Toaster } from './_components/ui/sonner';

// (Commented-out block removed for clarity and maintainability)

const interDisplay = localFont({
  src: [
    {
      path: '../fonts/inter-display/InterVariable.woff2',
      weight: '100 900',
      style: 'normal',
    },
    {
      path: '../fonts/inter-display/InterVariable-Italic.woff2',
      weight: '100 900',
      style: 'italic',
    },
  ],
  display: 'swap',
  variable: '--font-inter-display',
});

// const onest = Onest({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),

  title: {
    default: APP_TITLE,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: env.NEXT_PUBLIC_APP_URL,
    siteName: APP_NAME,
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    images: [
      {
        url: '/images/og-image.webp',
        width: 1200,
        height: 630,
        alt: APP_TITLE,
        type: 'image/webp',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: APP_TITLE,
    description: APP_DESCRIPTION,
    images: ['/images/og-image.webp'],
  },
  category: 'technology',
  other: {
    'darkreader-lock': '',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${interDisplay.variable} antialiased`}
      suppressHydrationWarning
      data-darkreader-disable
    >
      <head>
        <meta name="darkreader-lock" />
        <meta name="color-scheme" content="light dark" />
      </head>
      <body>
        <ReactQueryProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <NextTopLoader />
            {children}
          </ThemeProvider>
        </ReactQueryProvider>
        <Toaster richColors closeButton />
      </body>
    </html>
  );
}
