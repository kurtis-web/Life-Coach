import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "LifeOS Coach",
  description: "Your life operating system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#0a0a0a] text-[#ededed] antialiased">
        <Nav />
        <main className="ml-60 min-h-screen p-8">{children}</main>
      </body>
    </html>
  );
}
