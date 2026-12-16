import { money } from "@/lib/format";
import type { createAdminClient } from "@/lib/supabase/admin";

const escapar = (texto: string) => texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Avisa por email que entró una compra pagada. Usa Resend; sin RESEND_API_KEY
 * o ORDER_NOTIFY_EMAIL no hace nada. Nunca lanza: un problema con el correo no
 * puede frenar el registro del pago.
 */
export async function sendOrderEmail(supabase: ReturnType<typeof createAdminClient>, orderId: string) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ORDER_NOTIFY_EMAIL;
  if (!key || !to) return;

  try {
    const [{ data: order }, { data: items }] = await Promise.all([
      supabase.from("orders").select("client_name, client_phone, client_email, shipping_address, total").eq("id", orderId).maybeSingle(),
      supabase.from("order_items").select("quantity, unit_price, products(name)").eq("order_id", orderId),
    ]);
    if (!order) return;

    const lineas = (items ?? []).map((item) => {
      const producto = (Array.isArray(item.products) ? item.products[0] : item.products) as { name?: string } | null;
      return `${item.quantity} x ${producto?.name ?? "Producto"} (${money(Number(item.unit_price))} c/u)`;
    });
    const envio =
      typeof order.shipping_address === "string"
        ? order.shipping_address
        : Object.values(order.shipping_address ?? {}).filter(Boolean).join(", ");

    const texto = [
      `Compra pagada en Manish 3D: ${money(Number(order.total))}`,
      "",
      ...lineas,
      "",
      `Cliente: ${order.client_name ?? "-"}`,
      `Teléfono: ${order.client_phone ?? "-"}`,
      `Email: ${order.client_email ?? "-"}`,
      `Envío: ${envio || "-"}`,
      "",
      `Pedido: https://www.manish3d.com/admin/pedidos`,
    ].join("\n");

    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        // El remitente de prueba de Resend solo entrega a la casilla dueña de la cuenta.
        from: process.env.ORDER_NOTIFY_FROM ?? "Manish 3D <onboarding@resend.dev>",
        to: [to],
        subject: `Nueva compra ${money(Number(order.total))} - ${order.client_name ?? "cliente"}`,
        text: texto,
        html: `<pre style="font:14px/1.5 sans-serif">${escapar(texto)}</pre>`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!respuesta.ok) console.error("No se pudo enviar el aviso de compra", respuesta.status, await respuesta.text());
  } catch (error) {
    console.error("No se pudo enviar el aviso de compra", error);
  }
}
