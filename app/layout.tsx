import { DemoProvider } from "@/lib/demo-store";
import { Shell } from "@/components/shell";
import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Suspense } from "react";
import { BootScreen } from "@/components/boot-screen";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "LeadGridX · Gulf Breeze Comfort Air",
  description:
    "Sample dispatch demo for Gulf Breeze Comfort Air. AI booking, auto-assignment, routes, and customer texts — presented by LeadGridX.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full bg-paper font-sans text-ink">
        <Suspense fallback={<BootScreen />}>
          <DemoProvider>
            <Shell>{children}</Shell>
          </DemoProvider>
        </Suspense>
      </body>
    </html>
  );
}
