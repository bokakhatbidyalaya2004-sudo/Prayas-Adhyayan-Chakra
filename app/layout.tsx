import type { Metadata } from "next";
import localFont from "next/font/local";
import { ScrollExperience } from "@/components/scroll-experience";
import "./globals.css";

const cantarell = localFont({
  src: [
    { path: "./fonts/cantarell/Cantarell-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/cantarell/Cantarell-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/cantarell/Cantarell-Italic.ttf", weight: "400", style: "italic" },
    { path: "./fonts/cantarell/Cantarell-BoldItalic.ttf", weight: "700", style: "italic" },
  ],
  variable: "--font-cantarell",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Prayas Adhyayan Chakra | Education, Culture & Community",
  description:
    "Founded in 1996 in Bokakhat, Assam, Prayas Adhyayan Chakra works for equitable education and cultural preservation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${cantarell.variable} ${cantarell.className}`}>
        {children}
        <ScrollExperience />
      </body>
    </html>
  );
}
