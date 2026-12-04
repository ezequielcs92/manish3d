import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Catálogo mayorista | Manish 3D",
  description: "Accesorios impresos en 3D para tiendas de juegos de mesa, rol y TCG. Precios por cantidad.",
  // Se comparte solo por link.
  robots: { index: false, follow: false },
};

export default function MayoristasLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#0d0c0f] text-white">{children}</div>;
}
