import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spielzettel",
  description: "Digitaler Spielzettel für Kniffel, Yatzy, Mäxchen & Darts",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
