# MY CAPITAL — Contexto del proyecto (para continuar en futuras sesiones)

Última actualización: 21 dic 2026 · Versión 0.2 (adaptada a iPhone)

## Qué es
Plataforma de inversión inmobiliaria en coinversión para MY CAPITAL (Joseph Attia y socios). Documento maestro: secciones 1–27 (recibido en dos partes).

## Arquitectura actual (v0.1)
- App web publicada como artifact de Claude, base de datos en la nube del artifact (`db`), archivos privados (`assets`), descargas (`downloads`).
- Archivos:
  - `engine.js` — motor financiero puro (centavos enteros, sin flotantes en registros). Fuente única de cálculos para pantalla, Excel y PDF.
  - `suite.js` — pruebas obligatorias secc. 24 (Plaza Demo) y 25. Corre en node (`node suite.js`) y dentro de la app (Pruebas del sistema).
  - `test.js` — pruebas unitarias del motor (`node test.js`).
  - `data.js` — capa de datos: una colección `mc_<entidad>` por tipo, un documento por registro; candado (lease) por proyecto para reservas; fallback a almacenamiento local.
  - `seed.js` — entorno de demostración ficticio (solo con botón).
  - `app.js` — núcleo de interfaz, permisos por perfil, cálculos compartidos (K), gráficas, formularios, exportaciones.
  - `v_inv.js` — portal del inversionista. `v_admin.js` — administración. `v_exec.js` — dirección, adquisiciones, asistente, socios, aliados, reportes, bitácora, pruebas, configuración.

## Arquitectura de producción recomendada (siguiente fase)
Next.js + TypeScript + PostgreSQL (Supabase) con Row Level Security por titular/proyecto, auth con invitación + MFA, almacenamiento privado con URLs firmadas, transacciones atómicas para reservas y conciliación, respaldos automáticos, PWA instalable. Portar `engine.js` a TypeScript tal cual (sus pruebas viajan con él).

## Limitaciones conocidas (no presentar como terminadas)
1. Permisos por titular se aplican en la app, NO en el servidor → no dar acceso a inversionistas externos hasta producción.
2. Usuarios: selector de usuario/perfil (sin contraseña ni MFA).
3. Estados de cuenta bancarios en PDF: pendiente. CSV y Excel funcionan.
4. Notificaciones correo/WhatsApp/push: pendiente.
5. Fotografías y galería: placeholder ilustrado; falta carga de fotos por proyecto.
6. Ocupación económica: requiere renta de mercado de áreas vacías.
7. IVA a favor (JAC): requiere saldo fiscal real.
8. PWA instalable: requiere dominio propio (service workers bloqueados en artifacts).
9. Mercado interno, asambleas, votaciones: etapa 4 (cesiones ya implementadas).
10. La participación propia de MY CAPITAL se excluye de la distribución a inversionistas y se valida como "explicada"; falta definir su tratamiento (tesorería vs. distribución a MY CAPITAL).

## Decisiones pendientes de Joseph
- Base de la comisión de administración (3%): ¿sobre renta con IVA o sin IVA? (las cifras de JAC del documento cuadran con renta cobrada incluyendo IVA).
- Términos de aliados (25% equity, escalones 15%/18%, 65% en venta): definir con abogados antes de activar.
- Porcentajes definitivos entre socios (hoy 20% c/u provisional).
- Tratamiento fiscal por proyecto (no aplicar el 0.9 pts de Monterrey a todos).
- Plaza Toscana: conciliar 15.53% publicado vs 15.54% con cifras redondeadas.
- Fecha de WeWork (11-jul-2034) pendiente de cotejo contractual.

## Pruebas ejecutadas (20 dic 2026)
- Motor: 13/13 unitarias; 18/18 obligatorias (Plaza Demo completa y pruebas 1–16, 19).
- Navegador (Chrome headless): todas las pantallas sin errores JS; flujos E2E 24/24 (doble autorización, pagos parciales, sobrepago bloqueado, inventario, saldo a favor, duplicados, devolución, reimportación, aislamiento de inversionista, persistencia, 390/768/1440 sin desbordamiento).
- Capacidad: 50 propiedades, 1,000 inversionistas, 6,650 cuotas → pantallas en 70–190 ms (aportaciones paginadas).

## v0.2 — Adaptación a iPhone (21 dic 2026)
- Encabezado compacto con botón de sesión (iniciales) que abre una hoja inferior: usuario, perfil, ocultar cantidades, modo oscuro, idioma.
- Barra inferior de 4 accesos por perfil + "Más"; respeta la zona segura del iPhone.
- Formularios como hojas inferiores; teclado numérico en importes; sin abrir teclado automáticamente.
- Tablas se convierten en tarjetas en pantallas angostas; gráficas dibujadas al ancho real (sin texto deformado).
- Cierre mensual con renglones legibles; adquisiciones y simulador muestran resultados primero en celular.
- Probado en iPhone SE (375), 15/16 (393) y Pro Max (430): 32 pantallas sin desbordes ni errores; flujos E2E 24/24.

## v0.3 — App propia (21 dic 2026)
- URL: https://josephattia24-ai.github.io/Finanzas-joseph/mycapital/ (carpeta `mycapital/` del repo josephattia24-ai/Finanzas-joseph, mismo esquema que RTM).
- Supabase: organización "MY CAPITAL" (plan gratis), proyecto `mycapital`, ref `yxljliabyvhivzvxnmlk` (East US). Esquema en `sql/schema.sql`.
- Tabla genérica `docs(col,id,data jsonb)` con colecciones `mc_*`, historial automático `docs_history`, archivos privados en bucket `mycapital`.
- Seguridad en servidor (RLS): perfiles en `profiles.roles[]` + `investor_id`. Inversionista solo lee filas con su `investorId`; no puede marcar pagos conciliados ni escribir a nombre de otro. Probado con transacción revertida (15/15 controles).
- Reserva atómica: función `mc_reserve` (bloqueo por proyecto + revisión de disponibilidad). Inventario público por proyecto en `mc_inventory` (trigger).
- El primer usuario que se registra queda como dirección; los demás sin acceso hasta que dirección les asigne perfiles (Configuración → Usuarios).
- "Simular usuario" solo existe mientras `settings.demo = true` (entorno de demostración) y solo para dirección.
- Cada despliegue: actualizar `version.txt` y los `?v=` de index.html (la app se recarga sola al detectar versión nueva).
- Pruebas: local (`node test.js`, `node suite.js`), E2E en navegador, e integración con servidor simulado.

## v0.4 — Directores, asistente, pendientes y plazas (21 dic 2026)
- Socios actuales: Joseph Attia (captación de capital), Gabriel Hanono (búsqueda y negociación de plazas), Benjamin Hanono (legal y due diligence). Porcentajes provisionales en partes iguales: confirmar.
- Perfiles: Director (direccion+admin+socio[+inversionista]) y Asistente (rol `asistente`; migración `sql/002_asistente.sql`): captura pero no autoriza, no concilia, no aparta, no ve `mc_corp` ni `mc_agreements`. Probado en servidor (11/11).
- Pendientes por director (`mc_tasks` + alertas automáticas con `area`): capital, adquisiciones, legal, operación, y "para los tres directores". Responsables por área en `settings.areas`.
- Adquisiciones = pipeline de plazas (`mc_prospects`): Prospecto → En análisis → En negociación → Due diligence → Firmada → Comprada, o Bateada con motivo. Análisis con `MC.deal` (montos, renta actual vs potencial → vacancia, mantenimiento, otros ingresos, IVA a favor, entradas/salidas). "Crear proyecto" pasa una plaza firmada a Proyectos.
- Vitant, JAC y Toscana cargadas como referencias históricas; sus estados (Firmada / Due diligence / En análisis) están por confirmar.
- Carga de demostración en bloque y botón "Volver a cargar demostración" (Configuración, solo dirección).

## v0.5 (21-dic-2026)
- Primeros datos reales cargados desde Excel directamente en la base privada (no en este repositorio).
- Nuevo: balance de la adquisición por proyecto, fee de un proyecto repartido entre socios específicos, cuotas "Por definir calendario" con alerta, término forzoso en contratos, categoría en CRM.

## v0.6 (21-dic-2026)
- Decisión de los socios: los tres directores pueden hacer todo; segunda firma apagada (se puede volver a activar en Configuración → Reglas de autorización).
- Bitácora convertida en "Historial de cambios": cambios en los datos (quién, cuándo, antes y después, deshacer con registros ligados), cambios a la app (commits de GitHub) y acciones registradas.
- Menú lateral encogido en todas las pantallas grandes; botón ☰ para abrirlo.

## v0.7 (21-dic-2026) — Portal del inversionista completo
- Decisiones de Joseph: avisos al celular; el inversionista ve todo de su plaza excepto a otros inversionistas; misma app y misma liga; video de instalación animado.
- Nuevo: avances de la plaza con fotos (Proyectos → Avances), "La plaza en números" y gastos para el inversionista, avisos (campana + Web Push con sw.js y función mc-push), botón Invitar a la app con mensaje para WhatsApp y columna App en Inversionistas.
- Base: sql/003_inversionistas.sql (alta automática por correo confirmado, permisos por plaza, mc_project_stats, avisos automáticos por disparador, push_subs) y sql/mc-push.ts (función de Supabase, desplegar con Verify JWT apagado).
- Regla: las descripciones de gastos las ven los inversionistas de la plaza; no poner nombres de inversionistas.


## v0.8 (21-dic-2026) — Mudanza
- La app se mudó de josephattia24-ai/Finanzas-joseph (carpeta mycapital/) al repositorio propio mycapitalmx/mycapitalmx.github.io. Liga nueva: https://mycapitalmx.github.io
- La liga vieja redirige a la nueva.

## v0.9 (24-dic-2026)
- Migración 003 aplicada en producción y función mc-push publicada (avisos al celular, alta automática por correo, el inversionista ve contratos, gastos y avances de sus plazas).
- Fase 1 del portal de socios: cobranza de rentas (v_ops.js), calendario, etapas LOI/levantamiento/escrituración, verificación en dos pasos.
- Etapa 1 del portal del inversionista (v_inv2.js): mapa de inversiones (Leaflet + OpenStreetMap, ubicación desde liga de Google Maps), rentas cobradas por mes/año separadas de la plusvalía, estado de cuenta por rango de meses y por plaza o consolidado, simulador en pesos por oportunidad, "Me interesa" con monto tentativo (alerta en el tablero y en Oportunidades), instrucciones de pago por plaza, documentos de la plaza por categoría (se guardan como updates kind='documento' con assetId).

## v0.10 · Presentaciones (dic-2026)
- Nueva sección "Presentaciones" (Dirección y Comercial; editan dirección y administración). Colección `mc_pres`, solo interna: el inversionista no la lee.
- Tipos: plaza comercial, local comercial, oficinas, por construir (BTS). Locales uno por recuadro o pegados desde Excel (reconoce un rent roll con encabezados y "Contrato: Ene 2026 – Dic 2027").
- Números en MC.presCalc (centavos): renta anual con IVA = (renta + mant.) × 12 × 1.16; fee de administración opcional (3% por omisión) sobre esa renta; NOI = renta anual c/IVA − gastos c/IVA − fee; CAP = NOI ÷ total. Cuadra al centavo con las corridas de presentaciones anteriores (la prueba usa datos ficticios: el repositorio es público).
- Fotos: se arreglan en el navegador al subirlas (bordes, niveles, balance, nitidez, peso) y se guarda la original; punto de enfoque, girar y enderezar a mano. Planos en PDF se convierten a imagen (pdf.js).
- Diapositivas 16:9 con estilo MY CAPITAL (Montserrat, azul marino y cobre). PDF con html2canvas + jsPDF; WhatsApp con compartir del iPhone. Mapa con OpenStreetMap y QR a Google Maps y a la app.
