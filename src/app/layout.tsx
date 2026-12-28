import type { Metadata, Viewport } from "next";
import { Archivo, Rubik } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { Provider } from "@/components/ui/provider";
import { Header } from "@/components/layout/header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Toaster } from "@/components/ui/toaster";
import { ServiceWorker } from "@/components/brand/service-worker";
import { BRAND } from "@/lib/brand";
import { SPLASHES } from "@/lib/splash";

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
});

// Sporty grotesque for headings & scores. Heavy weights carry the matchday feel.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  applicationName: BRAND.name,
  title: BRAND.name,
  description: BRAND.description,
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "default", startupImage: SPLASHES.map(({ url, media }) => ({ url, media })) },
  // Next.js writes only the newer mobile-web-app-capable, and an iPhone shows its start pictures only with this one.
  other: { "apple-mobile-web-app-capable": "yes" },
  // Scores and overs like 12.4 aren't phone numbers.
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets env(safe-area-inset-*) report real values, so bottom bars clear the
  // iPhone home bar.
  viewportFit: "cover",
  themeColor: "#2B0B13",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      className={`${rubik.variable} ${archivo.variable}`}
      lang="en"
      suppressHydrationWarning
    >
      <body>
        {/* Thin progress bar shown during route/page navigations. */}
        <NextTopLoader
          color="#DFB958"
          height={3}
          showSpinner={false}
          shadow="0 0 10px #DFB958, 0 0 5px #DFB958"
        />
        <Provider>
          <Toaster />
          <Header />
          {children}
          <BottomNav />
        </Provider>
        <ServiceWorker />
      </body>
    </html>
  );
}
