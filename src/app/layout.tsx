import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import TopNav from "@/components/top-nav";
import WorkflowStepper from "@/components/workflow-stepper";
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
        <WorkflowStepper />
        <main>{children}</main>
        <Analytics />
      </body>
    </html>
  );
}
