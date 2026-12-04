import Link from "next/link";
import { WholesaleForm } from "@/components/admin/wholesale-form";

export default function NuevoMayoristaPage() {
  return (
    <div>
      <header className="mb-8">
        <Link href="/admin/mayoristas" className="text-sm font-bold text-[#6f2fa3]">
          ← Mayoristas
        </Link>
        <h1 className="mt-2 text-4xl font-black tracking-tight text-[#10091b]">Nuevo producto mayorista</h1>
      </header>
      <WholesaleForm />
    </div>
  );
}
