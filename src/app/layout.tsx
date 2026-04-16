import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agent Analyse Trading",
  description:
    "Analyse de marche alimentee par IA — crypto, actions, forex",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-[#0a0a0a] text-[#ededed]">
        <header className="border-b border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-sm font-bold uppercase tracking-[0.2em] text-white">
                Trading Agent
              </h1>
              <p className="text-xs text-neutral-600 mt-0.5">
                Analyse de marche — IA
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-xs text-neutral-500">Actif</span>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">{children}</main>
        <footer className="border-t border-neutral-900 mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
            <p className="text-xs text-neutral-800 text-center">
              Les analyses generees sont a titre informatif uniquement et ne
              constituent pas un conseil en investissement.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
