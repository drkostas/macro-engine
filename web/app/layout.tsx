import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NavBar } from "@/components/nav-bar";
import { SiteFooter } from "@/components/site-footer";
import { UndoToastProvider } from "@/lib/use-undo-toast";
import { clientErrorScript } from "@/lib/visit-counter";
import "./globals.css";

/** Archivo, one file for all weights. It is served from here, so no visitor asks a font service. */
const archivo = localFont({ src: "./fonts/archivo.woff2", variable: "--font-archivo", weight: "100 900", display: "swap" });

export const metadata: Metadata = {
  title: "MacroEngine",
  description: "Smart nutrition tracking with real Garmin data",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MacroEngine",
  },
};

export const viewport: Viewport = {
  // The plum of globals.css, so the bar of the phone has the colour of the page.
  themeColor: "#3a1247",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${archivo.variable}`}>
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
        {/* Optional error reports: forwarded only when a collector is configured. */}
        <script dangerouslySetInnerHTML={{ __html: clientErrorScript() }} />
      </head>
      <body className="antialiased">
        <UndoToastProvider>
          <div className="scene">
            <NavBar />
            {children}
            <SiteFooter />
          </div>
        </UndoToastProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.register('/sw.js').catch(() => {});
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
