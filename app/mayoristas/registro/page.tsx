import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { WholesaleHeader } from "@/components/mayoristas/wholesale-header";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Crear cuenta | Mayoristas Manish 3D" };

export const dynamic = "force-dynamic";

export default async function Page() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/cuenta");

  return (
    <>
      <WholesaleHeader loggedIn={false} />
      <section className="flex justify-center px-4 py-14 sm:px-6 lg:py-20">
        <div className="w-full max-w-md">
          <div className="rounded-[2rem] border border-white/10 bg-[#151317] p-7 shadow-[0_28px_90px_rgba(0,0,0,0.45)] sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a772ca]">Cuenta mayorista</p>
            <h1 className="mt-3 text-4xl font-black tracking-[-0.05em]">Crear cuenta</h1>
            <p className="mt-3 text-sm leading-6 text-[#8f8b94]">Creá tu cuenta y después completá los datos de tu tienda. Te avisamos cuando esté aprobada.</p>
            <div className="mt-8">
              <Suspense fallback={null}>
                <AuthForm mode="registro" />
              </Suspense>
            </div>
          </div>
          <p className="mt-6 text-center text-sm text-[#8f8b94]">
            ¿Ya tenés cuenta?{" "}
            <Link className="font-bold text-white underline-offset-4 transition hover:text-[#a772ca] hover:underline" href="/ingresar">
              Ingresá
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
