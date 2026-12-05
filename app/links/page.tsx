import type { Metadata } from "next";
import Image from "next/image";
import { whatsappNumber } from "@/lib/store/contact";

// Página de enlaces para la bio de Instagram: manish3d.com/links
export const metadata: Metadata = {
  title: "Manish 3D | Enlaces",
  description: "Tienda online, Instagram y WhatsApp de Manish 3D.",
  alternates: { canonical: "/links" },
};

const instagramUrl = "https://www.instagram.com/manish.3d/";
const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hola! Vengo desde Instagram y quiero hacer una consulta.")}`;

const links = [
  {
    label: "Tienda online",
    hint: "manish3d.com",
    href: "/tienda",
    externo: false,
    icon: (
      <path d="M3 9.5 4.5 4h15L21 9.5M3 9.5h18M3 9.5V20h18V9.5M9 20v-6h6v6" />
    ),
  },
  {
    label: "WhatsApp",
    hint: "Consultas y pedidos personalizados",
    href: whatsappUrl,
    externo: true,
    icon: (
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19l-4 1Zm5-11.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a4.5 4.5 0 0 1-2.3-2.3l.8-1-1-2L9.5 8.5H9Z" />
    ),
  },
  {
    label: "Instagram",
    hint: "@manish.3d",
    href: instagramUrl,
    externo: true,
    icon: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
      </>
    ),
  },
];

export default function LinksPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0d0c0f] px-5 py-14 text-white">
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[34rem] -translate-x-1/2 rounded-full bg-[#6f2fa3]/35 blur-3xl" />
      <div className="relative w-full max-w-sm text-center">
        <Image
          src="/brand/logo-manish-3d-claro.svg"
          alt="Manish 3D"
          width={295}
          height={318}
          priority
          className="mx-auto h-28 w-auto"
        />
        <p className="mt-5 text-sm leading-6 text-[#aaa6ae]">
          Diseño e impresión 3D · Producción local · Envíos a todo el país
        </p>

        <ul className="mt-9 space-y-3">
          {links.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                {...(link.externo ? { target: "_blank", rel: "noreferrer" } : {})}
                className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 text-left backdrop-blur transition hover:border-[#a772ca] hover:bg-[#6f2fa3]/20"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#6f2fa3] text-white">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
                    {link.icon}
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{link.label}</span>
                  <span className="block truncate text-xs text-[#8f8b94]">{link.hint}</span>
                </span>
                <span className="text-xl text-[#77727c] transition group-hover:translate-x-1 group-hover:text-white" aria-hidden="true">›</span>
              </a>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-xs text-[#5f5a64]">© Manish 3D</p>
      </div>
    </main>
  );
}
