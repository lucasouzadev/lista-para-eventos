import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { AppFeel } from "@/components/AppFeel";

const host = process.env.VERCEL_ENV === "production" ? "lista.ponto.club" : (process.env.VERCEL_URL ?? "localhost:3000");
export const metadata: Metadata = {
  metadataBase: new URL(`${host.startsWith("localhost") ? "http" : "https"}://${host}`),
  title: "lista · quem leva o quê",
  description: "Crie uma lista, mande o link e cada um coloca o que vai levar.",
  openGraph: { locale: "pt_BR", siteName: "lista", type: "website" },
};
export const viewport: Viewport = { themeColor: "#1e1d1b", colorScheme: "dark", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}<AppFeel /></body></html>;
}
