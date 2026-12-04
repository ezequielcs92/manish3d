import Link from "next/link";
import { MakerWorldImporter } from "@/components/admin/makerworld-importer";
import { getCalculatorSettings } from "@/lib/calculadora/settings";

export default async function ImportarProductoPage() {
  const settings = await getCalculatorSettings();

  return (
    <div className="space-y-6">
      <header>
        <Link href="/admin/productos" className="text-sm font-bold text-[#8b8490] hover:text-[#6f2fa3]">
          ← Productos
        </Link>
        <h1 className="mt-2 text-4xl font-black tracking-tight text-[#10091b]">Importar desde MakerWorld</h1>
        <p className="mt-1 text-sm text-[#6b6472]">
          Elegí el perfil de impresión, revisá el precio y se carga como producto oculto para que lo publiques cuando quieras.
        </p>
      </header>
      <MakerWorldImporter tariff={{ electricityCostPerKwh: settings.electricityCostPerKwh, note: settings.note }} />
    </div>
  );
}
