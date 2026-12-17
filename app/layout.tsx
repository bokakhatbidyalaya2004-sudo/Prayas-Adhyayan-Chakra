import type { Metadata } from "next";
import "./globals.css";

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
      <body>{children}</body>
    </html>
  );
}
