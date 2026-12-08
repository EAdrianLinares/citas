# Guía de validación: Agenda de citas para un solo profesional

**Plan**: [plan.md](./plan.md) | **Modelo**: [data-model.md](./data-model.md) |
**Contratos**: [contracts/](./contracts/)

Cómo comprobar de punta a punta que la especificación funciona. No contiene código de la
implementación.

## Requisitos previos

- Node.js 22 LTS y npm.
- Proyecto de Supabase en la nube (plan gratis). No se usa Docker ni `supabase start`.
- Supabase CLI, usada con `npx supabase` (viene en las dependencias de desarrollo).
- Para publicar: cuenta gratis de Vercel y acceso al DNS de `negocioalclic.com`.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local  # VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY del proyecto en la nube
npx supabase login          # una vez por computador (abre el navegador)
npx supabase link --project-ref <ref>   # pide la contraseña de la base de datos
npx supabase db push        # aplica supabase/migrations/*.sql al proyecto en la nube
npm run dev                 # http://localhost:5173
```

En el panel de Supabase: Authentication → Sign In / Providers → Email → desactivar
"Confirm email" (piloto, research.md R11b).

## Pruebas automáticas

```bash
npm test                    # unitarias: funciones puras de src/dominio (sin red)
npm run test:bd             # integración contra el proyecto en la nube (incluido el caso 5)
```

`test:bd` necesita `SUPABASE_TEST_DB_URL` (Supabase → Connect → Session pooler) en `.env.local` o
`.env.test.local`. Las pruebas solo crean usuarios `@test.local` y al terminar los borran junto con
todo lo que crearon; nunca vacían tablas ni tocan datos de negocios reales.

Resultado esperado: todas pasan. El mapa de qué prueba cubre cada caso de aceptación está en
[plan.md](./plan.md).

## Escenarios de validación manual (en el celular o con vista móvil de 360 px)

1. **Registro (US2)**: en `/registro` crea "Barbería El Parche". Esperado: enlace
   `barberia-el-parche`. Repite con otra cuenta y el mismo nombre: aviso de enlace en uso con
   sugerencia `barberia-el-parche-2`.
2. **Preparar agenda (US2)**: crea "Corte clásico", $30.000, 30 min. Horario lunes a sábado
   9:00–12:00 y 14:00–19:00; domingo cerrado. Esperado: el servicio se ve como
   "Corte clásico · $30.000 · 30 min".
3. **Reserva (US1)**: en una ventana privada abre `/barberia-el-parche`, elige el servicio y un
   día hábil. Esperado: 9:00 a 11:30 y 14:00 a 18:30 cada 30 min. Reserva las 10:00 con nombre y
   WhatsApp `300 123 4567`, aceptando el aviso. Esperado: "Tu cita quedó reservada" con día, hora
   y servicio; las 10:00 ya no aparece.
4. **Validaciones (US1)**: intenta reservar sin aceptar el aviso y con WhatsApp `12345`.
   Esperado: no se guarda y cada campo dice qué corregir.
5. **Límite de 2 (US1)**: con el mismo WhatsApp reserva otra hora (pasa) y una tercera.
   Esperado: mensaje de límite de 2 citas.
6. **Simultáneas (US1, caso 5)**: abre la misma hora en dos navegadores y confirma en ambos casi
   a la vez. Esperado: uno reserva, el otro ve "Esa hora ya no está disponible. Escoge otra." con
   las horas actualizadas. (La prueba automática lo verifica de forma confiable.)
7. **Bloqueos (US4)**: crea un bloqueo de 13:00 a 14:00 y otro de 10:00 a 11:00 sobre la cita del
   paso 3. Esperado: el primero se crea y deja de verse en la página pública; el segundo se
   rechaza indicando la cita de las 10:00.
8. **Agenda y estados (US3)**: en `/panel` las citas aparecen ordenadas por hora. Marca una como
   "Atendido", otra como "No llegó" y cancela otra. Esperado: la cancelada libera su hora en la
   página pública.
9. **WhatsApp (US5)**: en el detalle de una cita toca "Confirmar por WhatsApp" y "Recordar por
   WhatsApp". Esperado: se abre `wa.me/573001234567` con el mensaje escrito; nada se envía solo.
10. **Resumen (US6)**: Esperado: citas del día sin canceladas, atendidas, no llegó, "Sin marcar"
    para reservadas ya pasadas y total en pesos solo de las atendidas.
11. **Borrar datos (US3)**: en una cita usa "Borrar datos del cliente" y confirma. Esperado: las
    citas pasadas muestran "Cliente eliminado" y las futuras de ese cliente quedan canceladas.
12. **Hora de Colombia**: cambia la zona horaria del computador a otra (ej.: Madrid) y recarga la
    página pública. Esperado: las mismas horas que antes.
13. **Conexión lenta**: en las herramientas del navegador limita la red a "3G lenta". Esperado:
    la página pública muestra horas en menos de 3 s y estados de carga claros.

## Publicación

1. Crear proyecto gratis en Supabase; aplicar migraciones con `npx supabase db push`.
2. Activar `pg_cron` (lo hace la migración) y comprobar el trabajo diario en `cron.job`.
3. En Vercel: importar el repositorio, variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`,
   dominio `agenda.negocioalclic.com` (registro CNAME en el DNS).
4. En Supabase Auth: URL del sitio y de redirección `https://agenda.negocioalclic.com`, y "Confirm email" desactivado durante el piloto.
5. Repetir los escenarios 1, 3 y 9 en producción desde un celular con datos móviles.
