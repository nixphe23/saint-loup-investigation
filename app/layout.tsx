import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saint-Loup Investigation",
  description: "Jeu d'enquête grandeur nature — une expérience immersive et fictive.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Investigation" },
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
