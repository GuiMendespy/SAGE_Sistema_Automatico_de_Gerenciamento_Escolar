import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SAGE — Grade de Aulas",
  description: "Monte e publique a grade horária da sua escola.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
