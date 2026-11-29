import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { loadPublicSettings } from "@/lib/api/settings";
import { siteOrigin } from "@/lib/api/sitemap";

/** The store settings come from the API and are cached for five minutes, so a changed name or strip shows without a rebuild. */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { store_name } = await loadPublicSettings();
  return {
    metadataBase: new URL(siteOrigin()),
    title: { default: `${store_name} | Nationwide Shopping`, template: `%s | ${store_name}` },
    description: `${store_name}: nationwide online store with Cash on Delivery, bKash and Nagad checkout, and delivery across Bangladesh.`,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await loadPublicSettings();
  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const savedTheme = localStorage.getItem('bd_ecom_theme');
                if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-emerald-500 selection:text-white transition-colors duration-200"
      >
        <Providers settings={settings}>{children}</Providers>
      </body>
    </html>
  );
}
