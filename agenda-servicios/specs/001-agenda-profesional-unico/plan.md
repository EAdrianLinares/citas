# Implementation Plan: Agenda de citas para un solo profesional (versión gratis)

**Branch**: `001-agenda-profesional-unico` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-agenda-profesional-unico/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Agenda en línea para un negocio con un solo profesional: el profesional registra su negocio,
servicios, horario y bloqueos; el cliente reserva sin cuenta desde `agenda.negocioalclic.com/:enlace`
viendo solo horas realmente disponibles; el profesional gestiona su agenda, estados, mensajes de
WhatsApp y resumen del día desde el celular.

Enfoque técnico: aplicación de una sola página (Vite + React + TypeScript + Tailwind) en Vercel,
y Supabase (PostgreSQL + Auth) como base de datos y seguridad. Las reglas de horas disponibles,
resumen, WhatsApp y formato son funciones puras en TypeScript probadas primero con Vitest. La base
de datos es la garantía final: restricción de exclusión contra citas cruzadas, RLS por negocio y
tres funciones públicas para que el cliente consulte y reserve sin ver datos de nadie.

## Technical Context

**Language/Version**: TypeScript 5.x (modo estricto), SQL/PL/pgSQL en PostgreSQL 15+ (Supabase)

**Primary Dependencies**: React 19, React Router 7, Tailwind CSS 4 (`@tailwindcss/vite`),
`@supabase/supabase-js` 2, `date-fns` 4 + `@date-fns/tz`; Vite como empaquetador. Justificación
de cada una en [research.md](./research.md) (R12).

**Storage**: Supabase PostgreSQL (plan gratis) con extensiones `btree_gist` y `pg_cron`;
migraciones SQL versionadas en `supabase/migrations/`.

**Testing**: Vitest. Dos grupos: `unidad` (funciones puras, sin red) e `integracion-bd` (contra la
proyecto de Supabase en la nube, sin Docker: reglas, RLS, concurrencia; solo crean y borran usuarios @test.local).

**Target Platform**: Navegadores de celular (Chrome Android, Safari iOS de los últimos 2 años) y
de computador; sitio estático en Vercel.

**Project Type**: Aplicación web (SPA + backend gestionado Supabase, sin servidor propio).

**Performance Goals**: horas disponibles visibles en < 3 s en 3G lenta (SC-005); reserva completa
en < 1 min (SC-001); paquete JavaScript inicial de la página pública ≤ 150 KB comprimido.

**Constraints**: solo planes gratuitos; todas las horas en America/Bogota; precios enteros en COP;
interfaz en español de Colombia; ancho de referencia 360 px; datos del cliente limitados a nombre
y WhatsApp (Ley 1581).

**Scale/Scope**: piloto de decenas de negocios, cada uno con hasta ~40 citas/día; 12 rutas de
interfaz ([contracts/rutas.md](./contracts/rutas.md)); 7 tablas.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo se cumple | Estado |
|-----------|----------------|--------|
| I. Idioma y claridad | Interfaz en español de Colombia; cada código de error tiene un mensaje "qué pasó + qué hacer" ([contracts/rpc.md](./contracts/rpc.md)); nunca se muestran errores técnicos. | ✅ |
| II. Primero el celular | Pantallas diseñadas a 360 px; meta de < 3 s en 3G; límite de tamaño del paquete; estados de carga y sin conexión. | ✅ |
| III. La base de datos protege las reglas | Exclusión `btree_gist` sobre `tstzrange` ignorando canceladas; RLS, políticas y permisos de cada tabla en su misma migración (7 tablas, incluida `enlaces_reservados`); permisos por defecto de Supabase revocados en tablas y funciones, `GRANT EXECUTE` solo según [contracts/rpc.md](./contracts/rpc.md); enlaces reservados validados por disparador; `crear_reserva` revalida todo; candado por profesional para bloqueos vs citas. | ✅ |
| IV. Hora y dinero de Colombia | `timestamptz` + `America/Bogota` en SQL y `@date-fns/tz` en TS; hora actual del servidor; `precio_cop integer`; `formatearPesos` → `$30.000`. | ✅ |
| V. Pruebas primero | Funciones puras de `src/dominio` con pruebas antes del código; cada escenario de aceptación tiene al menos una prueba (mapa abajo); caso 5 contra la base real. | ✅ |
| VI. Simple y sin costos | Sin servidor propio; 6 dependencias de ejecución justificadas (R12); sin librerías de formularios, estado ni componentes. Vercel gratis solo durante el piloto sin cobro, según la excepción de la constitución 1.1.0 (R13). | ✅ |
| VII. Avance por partes | Solo lo de la spec 001. El modelo asocia citas, horarios y bloqueos a `profesional_id` (pedido del usuario) sin construir nada de varios profesionales. | ✅ |
| VIII. Datos mínimos | Solo nombre y WhatsApp; aceptación del aviso guardada; borrado a los 6 meses (`pg_cron`) y a pedido. | ✅ |

**Nota VI**: el plan Hobby de Vercel es para uso no comercial. La constitución 1.1.0 lo permite
solo mientras no se cobre a ningún negocio; antes del primer cobro se pasa a Vercel Pro o a otro
hosting estático con uso comercial gratis, con su enmienda. El sitio es estático y portable.
Resultado del gate: **PASA**.

**Re-check después de la Fase 1** (data-model, contratos, quickstart): **PASA**.

**Re-check tras el análisis del 2026-12-08** (hallazgos D1, D2, S1, I1, C1, F1, F2, U1, U2):
corregidos en constitución, spec, data-model, contratos y tareas; **PASA**.

## Project Structure

### Documentation (this feature)

```text
specs/001-agenda-profesional-unico/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones R1–R13
├── data-model.md        # Fase 1: tablas, restricciones, estados, permisos
├── quickstart.md        # Fase 1: guía de validación
├── contracts/
│   ├── rpc.md           # Funciones de base de datos y códigos de error
│   ├── dominio.md       # Firmas de funciones puras
│   └── rutas.md         # Rutas de la interfaz
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks; no lo crea este comando)
```

### Source Code (repository root)

```text
src/
├── dominio/                 # Funciones puras (sin red ni reloj) + sus pruebas *.test.ts
│   ├── disponibilidad.ts
│   ├── horario.ts
│   ├── resumen.ts
│   ├── whatsapp.ts
│   ├── enlace.ts
│   ├── formato.ts
│   ├── reserva.ts
│   └── errores.ts
├── datos/                   # Cliente Supabase y envoltorios de RPC/consultas tipadas
│   ├── supabase.ts
│   ├── publico.ts
│   └── panel.ts
├── paginas/
│   ├── publico/             # /:enlace, /privacidad
│   ├── cuenta/              # /registro, /entrar, /recuperar
│   └── panel/               # agenda, cita, servicios, horario, bloqueos, negocio
├── componentes/             # Botones, campos, tarjetas, estados de carga/error
├── App.tsx                  # Rutas
└── main.tsx

supabase/
├── config.toml
├── migrations/              # 0001_esquema.sql, 0002_rls.sql, 0003_funciones.sql, 0004_cron.sql …
└── seed.sql                 # Datos de prueba locales

tests/
└── bd/                      # Integración contra el proyecto en la nube (*.test.ts)

vercel.json                  # Reescritura SPA
vitest.config.ts             # Proyectos: unidad (src/**) y bd (tests/bd/**)
```

**Structure Decision**: un solo proyecto web en la raíz. No hay backend propio: la lógica de
servidor vive en migraciones SQL de Supabase. Las pruebas unitarias van junto al código de
`src/dominio`; las de base de datos en `tests/bd` porque necesitan conexión al proyecto en la nube y se ejecutan aparte.

## Mapa de pruebas (Principio V)

Cada escenario de aceptación de la spec tiene al menos una prueba automática.

| Escenario | Prueba | Tipo |
|-----------|--------|------|
| US1-1 Horario 9–12, 30 min → 9:00…11:30 | `calcularHorasDisponibles` | unidad |
| US1-2 Cita 10:00–10:30 → sin 10:00 | `calcularHorasDisponibles` | unidad |
| US1-3 Servicio 60 min → sin 11:30 | `calcularHorasDisponibles` + `crear_reserva` rechaza 11:30 (`FUERA_DE_HORARIO`) | unidad + bd |
| US1-4 Bloqueo 10–11 → nada cruzado | `calcularHorasDisponibles` + `crear_reserva` rechaza | unidad + bd |
| US1-5 Reservas simultáneas → 1 guardada | Dos `crear_reserva` en paralelo (`Promise.all`), también con cruce parcial; exactamente 1 cita | bd |
| US1-6 Hoy sin horas pasadas | `calcularHorasDisponibles` con `ahora` + `crear_reserva` rechaza (`HORA_PASADA`) | unidad + bd |
| US1-7 Mensaje de confirmación | `mensajeConfirmacion`, `formatearFecha/Hora` | unidad |
| US1-8 Validaciones y aviso | `validarDatosReserva` + `crear_reserva` (`DATOS_INVALIDOS`, `PRIVACIDAD_NO_ACEPTADA`) | unidad + bd |
| US1-9 Límite de 2 por WhatsApp | `crear_reserva` (`LIMITE_CITAS`), con formatos distintos del mismo número | bd |
| US2-1 Enlace desde el nombre | `crearEnlace` + `crear_negocio` | unidad + bd |
| US2-2 Enlace repetido + sugerencia | `enlace_disponible`, `crear_negocio` (`ENLACE_EN_USO`) | bd |
| US2-3 Servicio "$30.000 · 30 min" | `formatearPesos` + inserción con RLS | unidad + bd |
| US2-4 Dos rangos / domingo cerrado | `calcularHorasDisponibles` con dos rangos + `disponibilidad_publica` (rangos del lunes, domingo vacío) + exclusión `RANGOS_CRUZADOS` | unidad + bd |
| US2-5 Sin servicios u horario | `negocio_publico.tiene_horario` / lista vacía → mensaje | bd + unidad (`mensajeDeError`) |
| US3-1 Agenda ordenada | Consulta de agenda con RLS (orden por inicio) | bd |
| US3-2/3 Atendido / No llegó | `update estado` permitido; otras columnas denegadas | bd |
| US3-4 Cancelar libera la hora | Cancelar y volver a reservar la misma hora | bd |
| US3-5 Otros días | Consulta de agenda por fecha local | bd |
| US3-6 Borrar datos del cliente | `borrar_datos_cliente` anonimiza pasadas y cancela futuras | bd |
| US4-1/2 Bloqueo por horas / día completo | `calcularHorasDisponibles` + `disponibilidad_publica` | unidad + bd |
| US4-3 Bloqueo sobre cita | Disparador (`BLOQUEO_CON_CITAS`) | bd |
| US4-4 Eliminar bloqueo | Borrar y consultar disponibilidad | bd |
| US5-1/2 WhatsApp confirmar/recordar | `enlaceWhatsapp`, `normalizarWhatsapp` | unidad |
| US6-1/2/3 Resumen y "Sin marcar" | `resumenDelDia`, `etiquetaCita` | unidad |
| FR-004 Aislamiento entre negocios | Negocio B no ve ni modifica datos de A; anónimo no lee tablas ni ejecuta funciones internas | bd |
| FR-002 Enlaces reservados | Crear o editar un negocio con `panel` → `ENLACE_RESERVADO`; lista TS = lista BD | bd |
| FR-032 Borrado a 6 meses | `purgar_datos_vencidos` con fechas simuladas | bd |

## Complexity Tracking

Sin violaciones de la constitución que justificar. La validación de horas existe en TypeScript y
en SQL a propósito (ver [research.md](./research.md) R3); ambas se prueban con los mismos casos.
