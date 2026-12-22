# Contrato: funciones de base de datos (RPC)

Se llaman con `supabase.rpc(nombre, parámetros)`. Todas usan `SECURITY DEFINER` con
`search_path` fijo, salvo indicación. Los errores se lanzan con un **código** estable en el
mensaje (ej.: `HORA_NO_DISPONIBLE`); la pantalla traduce cada código a un mensaje en español claro
(ver tabla al final). Fechas y horas en ISO 8601 con desfase (`2026-12-11T15:00:00-05:00`).

## Quién puede ejecutar cada función

Supabase da por defecto permiso de ejecución a todos; una migración temprana lo quita y cada
función recibe `GRANT EXECUTE` solo para estos roles:

| Función | anon | authenticated | Nadie (solo interna) |
|---------|------|---------------|----------------------|
| `negocio_publico` | ✅ | ✅ | |
| `disponibilidad_publica` | ✅ | ✅ | |
| `crear_reserva` | ✅ | ✅ | |
| `enlace_disponible` | ✅ | ✅ | |
| `crear_negocio` | | ✅ | |
| `borrar_datos_cliente` | | ✅ | |
| `purgar_datos_vencidos` | | | ✅ (solo `pg_cron`) |
| Funciones de disparadores | | | ✅ |

**Excepción**: los constructores del tipo de rango `timerange` (`timerange`, `timemultirange`)
los crea `supabase_admin` con ejecución para todos y las migraciones no pueden revocarla. Solo
arman valores de rango y no leen ni escriben datos.

**Nota técnica**: el permiso de ejecución que Postgres da a todos sobre funciones nuevas es una
regla global; se quita con `alter default privileges revoke execute on functions from public`
**sin** `in schema` (migración `0005`).

## Públicas (rol `anon` y `authenticated`)

### `enlace_disponible(p_enlace text) → jsonb`

`{ "disponible": true }` o `{ "disponible": false, "motivo": "ENLACE_EN_USO", "sugerencia": "barberia-el-parche-2" }`.
Revisa formato (`motivo`: `ENLACE_INVALIDO`, sin sugerencia), la tabla `enlaces_reservados`
(`ENLACE_RESERVADO`) y uso (`ENLACE_EN_USO`). Se usa en el registro y al editar el enlace.

### `negocio_publico(p_enlace text) → jsonb`

Datos para la página pública.

```json
{
  "nombre": "Barbería El Parche",
  "enlace": "barberia-el-parche",
  "tiene_horario": true,
  "servicios": [
    { "id": "uuid", "nombre": "Corte clásico", "precio_cop": 30000, "duracion_min": 30 }
  ]
}
```

- Solo servicios activos, ordenados por nombre.
- Errores: `NEGOCIO_NO_EXISTE`.

### `disponibilidad_publica(p_enlace text, p_fecha date) → jsonb`

Insumos para calcular horas disponibles de un día (hora de Colombia). No incluye nombres ni
teléfonos.

```json
{
  "fecha": "2026-12-11",
  "ahora": "2026-12-11T09:42:10-05:00",
  "rangos_atencion": [ { "inicio": "2026-12-11T09:00:00-05:00", "fin": "2026-12-11T12:00:00-05:00" } ],
  "bloqueos":        [ { "inicio": "2026-12-11T13:00:00-05:00", "fin": "2026-12-11T14:00:00-05:00" } ],
  "ocupados":        [ { "inicio": "2026-12-11T10:00:00-05:00", "fin": "2026-12-11T10:30:00-05:00" } ]
}
```

- `ocupados` = citas no canceladas que tocan ese día.
- Errores: `NEGOCIO_NO_EXISTE`, `FECHA_FUERA_DE_RANGO` (antes de hoy o después de hoy + 5 días).

### `crear_reserva(p_enlace text, p_servicio_id uuid, p_inicio timestamptz, p_nombre text, p_whatsapp text, p_acepta_privacidad boolean, p_solicitud_id uuid) → jsonb`

Crea la cita. Valida todo de nuevo en la base, bajo el candado del profesional, en este orden:

1. Negocio existe → si no, `NEGOCIO_NO_EXISTE`.
2. Servicio activo del negocio → `SERVICIO_NO_DISPONIBLE`.
3. Nombre no vacío (1–80) y WhatsApp normalizable a `573XXXXXXXXX` → `DATOS_INVALIDOS`.
4. `p_acepta_privacidad = true` → `PRIVACIDAD_NO_ACEPTADA`.
5. Si `p_solicitud_id` ya existe → devuelve esa cita (sin error).
6. `p_inicio > now()` → `HORA_PASADA`.
7. Fecha local entre hoy y hoy + 5 días → `FECHA_FUERA_DE_RANGO`.
8. `p_inicio` está en la cuadrícula de 30 min de un rango de atención y `inicio + duración` cabe
   dentro de ese mismo rango → `FUERA_DE_HORARIO`.
9. No cruza bloqueos → `HORA_NO_DISPONIBLE`.
10. El WhatsApp tiene menos de 2 citas pendientes en el negocio → `LIMITE_CITAS`.
11. Inserta; si la restricción de exclusión salta (`23P01`) → `HORA_NO_DISPONIBLE`.

Anticipación mínima: ninguna más allá de que la hora no haya pasado (spec, Assumptions).

Respuesta:

```json
{
  "cita_id": "uuid",
  "negocio": "Barbería El Parche",
  "servicio": "Corte clásico",
  "inicio": "2026-12-11T15:00:00-05:00",
  "fin": "2026-12-11T15:30:00-05:00",
  "precio_cop": 30000
}
```

## Del profesional (rol `authenticated`)

### `crear_negocio(p_nombre text, p_enlace text) → jsonb`

Crea negocio y su único profesional en una transacción. Devuelve `{ "negocio_id", "enlace" }`.
Errores: `YA_TIENE_NEGOCIO`, `ENLACE_INVALIDO`, `ENLACE_RESERVADO`, `ENLACE_EN_USO` (la
sugerencia va en el detalle del error), `DATOS_INVALIDOS`.

### `borrar_datos_cliente(p_cita_id uuid) → jsonb`

Verifica que la cita es de un negocio de `auth.uid()`. Para todas las citas de ese negocio con el
mismo WhatsApp: pone nombre, WhatsApp y aceptación en `NULL`, llena `datos_borrados_en` y cancela
las `reservada` futuras. Devuelve `{ "citas_anonimizadas": 3, "citas_canceladas": 1 }`.
Errores: `CITA_NO_EXISTE`, `DATOS_YA_BORRADOS`.

### Operaciones directas sobre tablas (con RLS)

- Negocio: `update` de `nombre` y `enlace` en `negocios`. El disparador rechaza enlaces
  reservados (`ENLACE_RESERVADO`); un enlace repetido falla por `UNIQUE` → `ENLACE_EN_USO`.
- Servicios: `insert`/`update` en `servicios`.
- Horario: `insert`/`update`/`delete` en `horario_semanal` (la pantalla reemplaza los rangos de un
  día). Error de exclusión → `RANGOS_CRUZADOS`.
- Bloqueos: `insert`/`delete` en `bloqueos`. Error del disparador → `BLOQUEO_CON_CITAS`.
- Estado de cita: `update citas set estado = …`. Error de exclusión al reactivar una cancelada →
  `HORA_NO_DISPONIBLE`.
- Agenda: `select` de `citas` por rango de fechas.

## Interna (sin acceso de clientes)

### `purgar_datos_vencidos() → integer`

Ejecutada por `pg_cron` todos los días a las 08:00 UTC (3:00 a. m. de Colombia). Borra los datos
personales vencidos (FR-032) y devuelve cuántas citas anonimizó.

## Códigos de error → mensaje en pantalla

| Código | Mensaje |
|--------|---------|
| NEGOCIO_NO_EXISTE | No encontramos este negocio. Revisa el enlace que te enviaron. |
| SERVICIO_NO_DISPONIBLE | Este servicio ya no está disponible. Elige otro. |
| DATOS_INVALIDOS | Revisa tu nombre y tu número de WhatsApp (10 dígitos, empieza por 3). |
| PRIVACIDAD_NO_ACEPTADA | Para reservar, acepta el aviso de privacidad. |
| HORA_PASADA | Esa hora ya pasó. Escoge otra. |
| FECHA_FUERA_DE_RANGO | Solo puedes reservar desde hoy hasta 5 días adelante. |
| FUERA_DE_HORARIO | Esa hora ya no está en el horario de atención. Escoge otra. |
| HORA_NO_DISPONIBLE | Esa hora ya no está disponible. Escoge otra. |
| LIMITE_CITAS | Ya tienes 2 citas reservadas en este negocio. Si necesitas otra, escríbele por WhatsApp. |
| YA_TIENE_NEGOCIO | Tu cuenta ya tiene un negocio registrado. |
| ENLACE_INVALIDO | El enlace solo puede tener letras sin tilde, números y guiones (3 a 50). |
| ENLACE_RESERVADO | Ese enlace no se puede usar. Prueba con otro. |
| ENLACE_EN_USO | Ese enlace ya está en uso. Te sugerimos: {sugerencia}. |
| RANGOS_CRUZADOS | Dos rangos del mismo día se cruzan. Ajusta las horas. |
| BLOQUEO_CON_CITAS | Hay una cita a las {hora} en ese rango. Cancélala antes de crear el bloqueo. |
| CITA_NO_EXISTE | No encontramos esa cita. Recarga la agenda. |
| DATOS_YA_BORRADOS | Los datos de este cliente ya fueron borrados. |
| CUENTA_YA_EXISTE (Auth, al registrarse) | Ya existe una cuenta con ese correo. Entra o recupera tu contraseña. |
| CLAVE_DEBIL (Auth, al registrarse o cambiarla) | La contraseña debe tener al menos 6 caracteres. |
| DEMASIADOS_CORREOS (Auth, límite de envío de correos) | Ya enviamos un correo hace poco. Espera unos minutos e intenta de nuevo. |
| CORREO_SIN_CONFIRMAR (Auth, al entrar con "Confirm email" activo) | Primero confirma tu correo con el enlace que te enviamos. |
| CREDENCIALES_INVALIDAS (Auth, al entrar) | El correo o la contraseña no coinciden. Revísalos e intenta de nuevo. |
| (sin conexión) | No hay conexión. Revisa tus datos o wifi e intenta de nuevo. |
| (otro) | Algo salió mal. Intenta de nuevo en un momento. |
