// Informe de analíticas en JSON, para evaluarlo fuera del panel.
// Uso: node scripts/analiticas.mjs [días]   (lee .env.local; solo lectura)
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const dias = Number(process.argv[2]) || 30;
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data, error } = await supabase.rpc("analytics_report", { p_days: dias });
if (error) {
  console.error(error.message);
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(data, null, 2));
}
