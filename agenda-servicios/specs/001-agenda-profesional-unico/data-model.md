# Modelo de datos (Fase 1): Agenda de citas para un solo profesional

**Fecha**: 2026-12-08 | **Plan**: [plan.md](./plan.md) | **Decisiones**: [research.md](./research.md)

Base: PostgreSQL en Supabase. Extensiones: `btree_gist`, `pg_cron`. Todas las tablas tienen RLS
activado desde su migración (Principio III). Todos los momentos son `timestamptz`; las fechas
locales se interpretan en `America/Bogota` (Principio IV). Precios en pesos enteros (`integer`).

## Tipos

- `estado_cita`: enum `reservada | atendida | no_llego | cancelada`.
  Etiquetas en pantalla: "Reservada", "Atendido", "No llegó", "Cancelada".
  "Sin marcar" no es un estado: es la etiqueta de una cita `reservada` cuyo fin ya pasó (FR-025).
- `timerange`: `CREATE TYPE timerange AS RANGE (subtype = time)` para rangos de atención.

## Entidades

### negocios

| Campo | Tipo | Reglas |
|-------|------|--------|
| id | uuid PK | `gen_random_uuid()` |
| dueno_id | uuid | FK `auth.users`, **UNIQUE** (una cuenta = un negocio, FR-002) |
| nombre | text | 2–80 caracteres, sin espacios al inicio/fin |
| enlace | text | **UNIQUE**; `CHECK (enlace ~ '^[a-z0-9]+(-[a-z0-9]+)*$')`, 3–50 caracteres; no puede estar en `enlaces_reservados` (disparador `BEFORE INSERT OR UPDATE OF enlace` → `ENLACE_RESERVADO`) |
| creado_en | timestamptz | `now()` |

### enlaces_reservados

| Campo | Tipo | Reglas |
|-------|------|--------|
| enlace | text PK | nombres de rutas de la app (R11): `entrar`, `registro`, `recuperar`, `panel`, `privacidad`, `api`, `admin`, `ayuda` |

- Fuente única de la lista para el disparador de `negocios`, `crear_negocio` y
  `enlace_disponible`. `ENLACES_RESERVADOS` en TypeScript es una copia para avisar al instante;
  una prueba verifica que coincidan.
- RLS activado y sin políticas: nadie la lee directamente; solo las funciones y el disparador.

### profesionales

| Campo | Tipo | Reglas |
|-------|------|--------|
| id | uuid PK | |
| negocio_id | uuid | FK `negocios` (cascade) |
| nombre | text | 1–80; en esta versión se copia del nombre del negocio |
| creado_en | timestamptz | |

En esta versión `crear_negocio` crea exactamente un profesional por negocio. No se pone
restricción única para no rehacer el modelo cuando lleguen varios profesionales.

### servicios

| Campo | Tipo | Reglas |
|-------|------|--------|
| id | uuid PK | |
| negocio_id | uuid | FK `negocios` (cascade) |
| nombre | text | 1–60 caracteres |
| precio_cop | integer | `>= 0` (FR-006) |
| duracion_min | integer | `BETWEEN 5 AND 480` (FR-006) |
| activo | boolean | default `true`; desactivar en vez de borrar si tiene citas |
| creado_en | timestamptz | |

### horario_semanal

| Campo | Tipo | Reglas |
|-------|------|--------|
| id | uuid PK | |
| negocio_id | uuid | FK `negocios` (cascade) |
| profesional_id | uuid | FK `profesionales` (cascade) |
| dia_semana | smallint | `BETWEEN 0 AND 6` (0 = domingo) |
| rango | timerange | no vacío, `[inicio, fin)`; `fin` máximo 23:59 |

- `EXCLUDE USING gist (profesional_id WITH =, dia_semana WITH =, rango WITH &&)`: sin rangos
  cruzados el mismo día (FR-008).
- Día sin filas = cerrado.

### bloqueos

| Campo | Tipo | Reglas |
|-------|------|--------|
| id | uuid PK | |
| negocio_id | uuid | FK `negocios` (cascade) |
| profesional_id | uuid | FK `profesionales` (cascade) |
| rango | tstzrange | no vacío, `[inicio, fin)`; día completo = 00:00 a 00:00 del día siguiente en Bogotá |
| nota | text | opcional, máximo 80 caracteres |
| creado_en | timestamptz | |

- Disparador `BEFORE INSERT OR UPDATE`: toma el candado del profesional (R2) y rechaza con
  `BLOQUEO_CON_CITAS` si cruza una cita no cancelada; el mensaje incluye la primera cita en
  conflicto (FR-010).
- Los bloqueos sí pueden cruzarse entre ellos.

### citas

| Campo | Tipo | Reglas |
|-------|------|--------|
| id | uuid PK | |
| negocio_id | uuid | FK `negocios` (cascade) |
| profesional_id | uuid | FK `profesionales` |
| servicio_id | uuid | FK `servicios` (restrict) |
| servicio_nombre | text | copia al reservar (historial estable) |
| rango | tstzrange | `[inicio, fin)`; `fin - inicio = duracion_min` |
| duracion_min | integer | copia al reservar (FR-023) |
| precio_cop | integer | copia al reservar (FR-023), `>= 0` |
| cliente_nombre | text NULL | 1–80 caracteres; `NULL` solo si los datos se borraron |
| cliente_whatsapp | text NULL | `^573[0-9]{9}$`; `NULL` solo si los datos se borraron |
| privacidad_aceptada_en | timestamptz NULL | obligatoria al reservar (FR-019); `NULL` tras borrar datos |
| datos_borrados_en | timestamptz NULL | se llena al borrar datos (FR-032, FR-033) |
| estado | estado_cita | default `reservada` |
| solicitud_id | uuid | **UNIQUE**; evita duplicados al reintentar (R9) |
| creado_en | timestamptz | |

Restricciones:

- `EXCLUDE USING gist (profesional_id WITH =, rango WITH &&) WHERE (estado <> 'cancelada')`:
  la garantía contra citas cruzadas y reservas simultáneas (FR-020).
- `CHECK ((datos_borrados_en IS NULL AND cliente_nombre IS NOT NULL AND cliente_whatsapp IS NOT
  NULL AND privacidad_aceptada_en IS NOT NULL) OR (datos_borrados_en IS NOT NULL AND
  cliente_nombre IS NULL AND cliente_whatsapp IS NULL AND privacidad_aceptada_en IS NULL))`.
- Índice `(negocio_id, cliente_whatsapp)` para el límite de 2 citas y el borrado.
- Índice `(profesional_id, lower(rango))` para la agenda por día.

## Transiciones de estado de una cita (FR-025)

```text
            ┌──────────── atendida ────────────┐
reservada ──┼──────────── no_llego ────────────┼── (correcciones entre estos tres
            └──────────── cancelada ───────────┘    y de vuelta a reservada)
```

- Cualquier cambio entre los cuatro estados está permitido para corregir errores.
- Pasar de `cancelada` a otro estado vuelve a ocupar el horario; si esa hora ya se tomó, la
  restricción de exclusión lo impide y la pantalla muestra "Esa hora ya fue tomada por otra cita".
- El sistema nunca cambia estados por su cuenta.

## Reglas derivadas

- **Cita activa**: `estado <> 'cancelada'` (ocupa horario).
- **Pendiente para el límite de 2** (FR-031): `estado = 'reservada' AND lower(rango) > now()`,
  agrupado por `negocio_id` + `cliente_whatsapp`.
- **Resumen del día** (FR-027): citas del día local con `estado <> 'cancelada'`; total =
  suma de `precio_cop` de las `atendida`; "Sin marcar" = `reservada` con `upper(rango) <= ahora`.
- **Datos vencidos** (FR-032): (negocio, WhatsApp) cuya cita más reciente terminó hace más de
  6 meses.

## Permisos (RLS y privilegios)

| Tabla | anon | authenticated (dueño del negocio) |
|-------|------|-----------------------------------|
| negocios | ninguno | SELECT y UPDATE (nombre, enlace) de su fila; INSERT solo vía `crear_negocio` |
| profesionales | ninguno | SELECT de los suyos |
| servicios | ninguno | SELECT, INSERT, UPDATE de los suyos (sin DELETE) |
| horario_semanal | ninguno | SELECT, INSERT, UPDATE, DELETE de los suyos |
| bloqueos | ninguno | SELECT, INSERT, DELETE de los suyos |
| citas | ninguno | SELECT de las suyas; UPDATE solo de la columna `estado` |

| enlaces_reservados | ninguno | ninguno |

Condición RLS común: `negocio_id IN (SELECT id FROM negocios WHERE dueno_id = auth.uid())`.
El acceso anónimo es solo por las funciones de [contracts/rpc.md](./contracts/rpc.md).

Reglas de aplicación (constitución, puertas de calidad):

- Cada migración que crea una tabla activa su RLS y define **en el mismo archivo** sus políticas
  y permisos de esta tabla.
- Una migración temprana quita a `anon` y `authenticated` los permisos que Supabase da por
  defecto sobre tablas y funciones del esquema `public` (incluidos los futuros, con
  `ALTER DEFAULT PRIVILEGES`). Cada función recibe `GRANT EXECUTE` solo para los roles que indica
  [contracts/rpc.md](./contracts/rpc.md).
