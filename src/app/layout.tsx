import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getProvider } from "@/data";

export const metadata: Metadata = {
  title: "Cartera Design",
  description:
    "Traduce la doctrina de grandes inversores en criterios cuantitativos y construye una cartera auditable.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const provider = getProvider();
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <SiteHeader providerLabel={provider.label} isSimulated={provider.isSimulated} />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
