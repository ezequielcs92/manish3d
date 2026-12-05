import Image from "next/image";
import Link from "next/link";

/** Encabezado del catálogo mayorista. Las rutas son las del subdominio. */
export function WholesaleHeader({ loggedIn, showOrder = false }: { loggedIn: boolean; showOrder?: boolean }) {
  return (
    <header className="border-b border-white/10 bg-[#0d0c0f]/95">
      <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/brand/logo-header-exact.png" alt="Manish 3D" width={228} height={40} className="h-auto w-36 sm:w-44" priority unoptimized />
          <span className="rounded-md bg-[#6f2fa3]/30 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-[#c49cde]">
            Mayoristas
          </span>
        </Link>
        <nav className="flex items-center gap-2">
          {showOrder ? (
            <a href="#pedido" className="hidden rounded-lg border border-white/15 px-4 py-2 text-sm font-bold transition hover:border-[#8a62ab] hover:bg-[#6f2fa3]/15 sm:inline-flex">
              Mi pedido
            </a>
          ) : null}
          <Link
            href={loggedIn ? "/cuenta" : "/ingresar"}
            className="rounded-lg bg-[#6f2fa3] px-4 py-2 text-sm font-bold transition hover:bg-[#8544b5]"
          >
            {loggedIn ? "Mi cuenta" : "Ingresar"}
          </Link>
        </nav>
      </div>
    </header>
  );
}
