import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bellwake: The Ashen Chime",
  description:
    "A complete original browser-based pixel-art party JRPG campaign.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
