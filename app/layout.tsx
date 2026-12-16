import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { Suspense } from "react";
import { Tracker } from "@/components/analytics/tracker";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  // Con dominio propio, las URLs de Open Graph y los canónicos salen absolutos.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.manish3d.com"),
  title: "Manish 3D | Diseño e impresión 3D",
  description: "Productos de autor, accesorios y piezas personalizadas impresas en 3D. Producción local y envíos a todo el país.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-AR"
      className={`${poppins.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}
        <Suspense fallback={null}>
          <Tracker />
        </Suspense>
      </body>
    </html>
  );
}
