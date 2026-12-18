import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Akuntansi UMKM Indonesia (PSAK)",
  description:
    "Aplikasi akuntansi berbasis web untuk UMKM Indonesia sesuai standar PSAK: COA, Jurnal Umum, Buku Besar, Laba Rugi, Neraca, Arus Kas, dan Export PDF/Excel.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
