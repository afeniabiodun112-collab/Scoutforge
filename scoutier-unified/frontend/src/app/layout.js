import './globals.css';
import Providers from '@/components/Providers';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://localhost:10000'),
  title: { default: 'Scoutforge — Personalised Email Outreach & Campaign Tools', template: '%s | Scoutforge' },
  description: 'Scoutforge is an email outreach workspace for personalised campaigns, contact research, URL scouting, message generation, and browser-assisted sending.',
  manifest: '/manifest.json',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: {
    capable: true,
    title: 'Scoutforge',
    statusBarStyle: 'black-translucent',
  },
  alternates: { canonical: 'https://scoutforge.onrender.com/' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
  keywords: ['email outreach','personalised email','email campaign tool','contact research','Gmail outreach','email automation'],
  openGraph: { type: 'website', url: 'https://scoutforge.onrender.com/', siteName: 'Scoutforge', title: 'Scoutforge — Personalised Email Outreach & Campaign Tools', description: 'Build personalised email campaigns, research contacts, and manage outreach from your own email app.' },
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
    'apple-mobile-web-app-title': 'Scoutforge',
  },
};

export const viewport = {
  themeColor: '#090d12',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // lets content go under notch/home indicator — true fullscreen
};

// Inline theme init before paint — prevents flash
const themeScript = `try{var t=localStorage.getItem('sc_theme')||'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <meta name="google-site-verification" content="g6C_joxr3E8NfT2MkZqZ_xQu93FWQ3V-OjvEzihw7so" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Fonts */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
