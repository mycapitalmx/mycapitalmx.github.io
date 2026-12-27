// MY CAPITAL · función "mc-users" (Supabase Edge Function, con "Verify JWT" ENCENDIDO).
// La usan los directores desde la app para crear o restablecer el acceso de un inversionista.
// - Usuario = inicial del nombre + primer apellido + día de nacimiento (2 dígitos), sin acentos ni espacios. Ej.: jattia24
// - Contraseña inicial = fecha de nacimiento (ddmmaaaa); al entrar por primera vez la app le pide crear la suya.
// - El inversionista ya no crea su propia cuenta: los registros abiertos están apagados.
// Solo responde a usuarios con perfil de dirección o administración (se valida aquí, con su sesión).
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const DOMAIN = "inversionista.mycapitalmx.app"; // correo interno, nunca recibe mensajes
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const clean = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
function baseUsername(name: string, birth: string) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  const day = (String(birth || "").match(/^\d{4}-\d{2}-(\d{2})$/) || [])[1];
  if (!parts.length || !day) return null;
  return clean(parts[0]).slice(0, 1) + clean(parts[1] || "") + day;
}
// Contraseña inicial = fecha de nacimiento en 8 números (díamesaño), ej. 24041999. Al entrar la app obliga a cambiarla.
function birthPassword(birth: string) {
  const m = String(birth || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + m[2] + m[1] : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await admin.auth.getUser(token);
    if (!who?.user) return json({ error: "Sesión no válida" }, 401);
    const { data: me } = await admin.from("profiles").select("roles").eq("user_id", who.user.id).maybeSingle();
    if (!me || !(me.roles || []).some((r: string) => r === "direccion" || r === "admin")) return json({ error: "Solo dirección puede crear accesos" }, 403);

    const { investorId } = await req.json();
    const { data: row } = await admin.from("docs").select("data").eq("col", "mc_investors").eq("id", investorId).maybeSingle();
    if (!row) return json({ error: "No encontré a ese inversionista" }, 404);
    const inv = row.data;

    // ¿Ya tiene acceso? Se restablece la contraseña y se conserva su usuario.
    const { data: prof } = await admin.from("profiles").select("user_id,email,roles").eq("investor_id", investorId).limit(1).maybeSingle();
    if (prof && (prof.roles || []).some((r: string) => r !== "inversionista")) return json({ error: "Esta persona también es director: su acceso se maneja aparte, no desde aquí" }, 400);
    const password = birthPassword(inv.birthDate);
    if (!password) return json({ error: "Falta la fecha de nacimiento del inversionista" }, 400);
    if (prof) {
      const { data: u } = await admin.auth.admin.getUserById(prof.user_id);
      const username = (u?.user?.user_metadata?.username) || inv.username || String(prof.email || "").split("@")[0];
      const { error } = await admin.auth.admin.updateUserById(prof.user_id, { password, user_metadata: { ...(u?.user?.user_metadata || {}), username, must_change: true } });
      if (error) return json({ error: error.message }, 400);
      await admin.from("docs").update({ data: { ...inv, username, accessResetAt: new Date().toISOString() } }).eq("col", "mc_investors").eq("id", investorId);
      return json({ username, password, reset: true });
    }

    const base = baseUsername(inv.name, inv.birthDate);
    if (!base) return json({ error: "Falta el nombre completo o la fecha de nacimiento del inversionista" }, 400);
    let username = base, n = 1, created = null;
    while (!created && n < 20) {
      const { data, error } = await admin.auth.admin.createUser({ email: `${username}@${DOMAIN}`, password, email_confirm: true,
        user_metadata: { username, name: inv.name, must_change: true } });
      if (!error) created = data.user;
      else if (/already|registered|exists/i.test(error.message)) { n++; username = base + n; }
      else return json({ error: error.message }, 400);
    }
    if (!created) return json({ error: "No pude generar un usuario libre" }, 400);
    const { error: pe } = await admin.from("profiles").upsert({ user_id: created.id, email: created.email, name: inv.name, roles: ["inversionista"], investor_id: investorId });
    if (pe) return json({ error: pe.message }, 400);
    await admin.from("docs").update({ data: { ...inv, username, accessCreatedAt: new Date().toISOString() } }).eq("col", "mc_investors").eq("id", investorId);
    return json({ username, password, reset: false });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
