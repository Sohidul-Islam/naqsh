import type { Metadata, Viewport } from "next";
import "./globals.css";

export const preferredRegion = "sin1";

export const viewport: Viewport = {
  themeColor: "#040b0a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "NAQSH | Eid-ul-Fitr 2027 Collection",
  description:
    "NAQSH Eid-ul-Fitr 2027 Collection: premium Panjabi and kurta pajama in Armani fabric. Prices from ৳ 3,620 to ৳ 7,672 including VAT.",
  openGraph: {
    type: "website",
    title: "NAQSH | Eid-ul-Fitr 2027 Collection",
    description:
      "NAQSH Eid-ul-Fitr 2027 Collection: premium Panjabi and kurta pajama in Armani fabric.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="js" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@700&family=Bodoni+Moda:ital,wght@0,500;1,500&family=Jost:wght@400;500&family=Italiana&family=Noto+Serif+Bengali:wght@400;500&family=Reem+Kufi:wght@400;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
