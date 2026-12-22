// MY CAPITAL · función "mc-push" (Supabase Edge Function).
// - GET: regresa la llave pública para que el celular se suscriba a los avisos.
// - POST {notif}: lee ese aviso de la base y lo manda a los celulares del inversionista.
//   No recibe el contenido del aviso: lo lee de la base, así que nadie puede mandar avisos inventados.
// Las llaves (VAPID) se generan la primera vez y se guardan en la tabla mc_push_keys (sin acceso desde la app).
// Desplegar con "Verify JWT" apagado: la llama el disparador de la base (pg_net) sin sesión.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const APP = "https://mycapitalmx.github.io/";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function keys() {
  let { data } = await sb.from("mc_push_keys").select("*").eq("id", 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await sb.from("mc_push_keys").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey });
    ({ data } = await sb.from("mc_push_keys").select("*").eq("id", 1).single());
  }
  return data as { public_key: string; private_key: string };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const k = await keys();
    if (req.method === "GET") return json({ publicKey: k.public_key });
    const { notif } = await req.json();
    const { data: row } = await sb.from("docs").select("data").eq("col", "mc_notifs").eq("id", notif).maybeSingle();
    if (!row || row.data.pushed) return json({ skipped: true });
    await sb.from("docs").update({ data: { ...row.data, pushed: true } }).eq("col", "mc_notifs").eq("id", notif);
    const { data: profs } = await sb.from("profiles").select("user_id").eq("investor_id", row.data.investorId);
    const ids = (profs || []).map((p: { user_id: string }) => p.user_id);
    if (!ids.length) return json({ sent: 0 });
    const { data: subs } = await sb.from("push_subs").select("*").in("user_id", ids);
    webpush.setVapidDetails(APP, k.public_key, k.private_key);
    const url = APP + "#" + (row.data.go || "inicio") + (row.data.param ? "-" + row.data.param : "");
    let sent = 0;
    for (const s of subs || []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: row.data.title, body: row.data.body, url, tag: notif }));
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint); // celular dado de baja
      }
    }
    return json({ sent });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
