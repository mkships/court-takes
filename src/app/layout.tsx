import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { TabBar } from "@/components/TabBar";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], variable: "--font-archivo" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "CourtTakes: debate tennis takes", template: "%s | CourtTakes" },
  description: "The day's best matches to pick, honest win chances with a reason for each, and your takes against CourtTake AI's. Free, for ATP and WTA fans.",
  // Each page's own address without its query, so search engines count every version of it as one. Pages that set `alternates` replace this.
  alternates: { canonical: "./" },
};

export const viewport: Viewport = { themeColor: "#1b3879" };

// Runs before the first paint, so a saved Night theme never flashes as Day.
const applyTheme = `try{if(localStorage.getItem("theme")==="night")document.documentElement.dataset.theme="night"}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable} data-theme="day" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <TabBar />
      </body>
    </html>
  );
}
