import type { Metadata } from "next";
import localFont from "next/font/local";
import { DataStatus } from "./features/data-status";
import "./globals.css";
import "./features/experience.css";
import "./features/workspace-frames.css";
import "./features/account-frames.css";
import "./features/public-frames.css";

const inter = localFont({ src: "./fonts/inter-regular.ttf", variable: "--font-inter", weight: "400", display: "swap" });
const calSans = localFont({ src: "./fonts/cal-sans-regular.ttf", variable: "--font-cal-sans", weight: "400", display: "swap" });
const poppins = localFont({ src: "./fonts/poppins-bold.ttf", variable: "--font-poppins", weight: "700", display: "swap" });
const fredoka = localFont({ src: "./fonts/fredoka-variable.ttf", variable: "--font-fredoka", weight: "300 700", display: "swap" });

export const metadata: Metadata = {
  title: "GoYan!",
  icons: { icon: "/logo.png" },
  description: "Find your next stay, salon appointment, restaurant, car rental, flight, or workplace with GoYan! Explore services and discover your next great booking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${calSans.variable} ${poppins.variable} ${fredoka.variable}`}>
      <body>{children}<DataStatus /></body>
    </html>
  );
}
