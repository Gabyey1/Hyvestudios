import type { Metadata } from "next";
import "./globals.css";
import "./monochrome.css";

export const metadata: Metadata = { title: "Hyvestudios · Event Registrants", description: "Private event registrant management workspace" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
