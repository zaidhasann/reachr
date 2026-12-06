import type { Metadata } from "next";
import { Inter } from "next/font/google";
import TopNav from "@/components/top-nav";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Reachr",
  description: "A thoughtful workspace for startup outreach.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        <TopNav />
        <main>{children}</main>
      </body>
    </html>
  );
}
