# Contrato: funciones puras del dominio (`src/dominio/`)

Sin acceso a red, base de datos ni reloj: todo lo que dependa del tiempo recibe `ahora`. Cada
función se escribe **después** de sus pruebas en Vitest (Principio V). Las horas son instantes
(`Date`/`TZDate`) y se interpretan en `America/Bogota`.

```ts
type Rango = { inicio: Date; fin: Date };          // [inicio, fin)

// disponibilidad.ts — FR-011 a FR-014; casos 1, 2, 3, 4 y 6
function calcularHorasDisponibles(entrada: {
  rangosAtencion: Rango[];   // del día, ya en instantes
  duracionMin: number;       // del servicio
  ocupados: Rango[];         // citas no canceladas
  bloqueos: Rango[];
  ahora: Date;               // hora del servidor
  intervaloMin?: number;     // 30 por defecto (FR-011)
}): Date[];                   // horas de inicio ordenadas

// horario.ts — apoyo a las pantallas de horario y bloqueos
// (los rangos de atención del día ya llegan como instantes desde disponibilidad_publica)
function rangosSeCruzan(rangos: { inicio: string; fin: string }[]): boolean;   // 'HH:mm'
function rangoDiaCompleto(fecha: string /* 'YYYY-MM-DD' en Bogotá */): Rango;  // 00:00 a 00:00 siguiente

// resumen.ts — FR-027
function resumenDelDia(citas: { estado: Estado; precioCop: number; fin: Date }[], ahora: Date):
  { citas: number; atendidas: number; noLlego: number; sinMarcar: number; totalCop: number };
function etiquetaCita(cita: { estado: Estado; fin: Date }, ahora: Date):
  'Reservada' | 'Sin marcar' | 'Atendido' | 'No llegó' | 'Cancelada';

// whatsapp.ts — FR-018, FR-026
function normalizarWhatsapp(entrada: string): string | null;   // '300 123-4567' → '573001234567'
function enlaceWhatsapp(tipo: 'confirmar' | 'recordar', cita: {
  whatsapp: string; cliente: string; negocio: string; servicio: string; inicio: Date;
}): string;   // https://wa.me/573001234567?text=...

// enlace.ts — FR-002, FR-003
function crearEnlace(nombre: string): string;   // 'Barbería El Parche' → 'barberia-el-parche'
function esEnlaceValido(enlace: string): boolean;
const ENLACES_RESERVADOS: readonly string[];

// formato.ts — Principio IV, FR-007
function formatearPesos(valor: number): string;               // 30000 → '$30.000'
function formatearHora(instante: Date): string;               // '3:00 p. m.'
function formatearFecha(instante: Date): string;              // 'viernes 11 de diciembre'

// reserva.ts — FR-017 a FR-019, FR-022
function validarDatosReserva(d: { nombre: string; whatsapp: string; aceptaPrivacidad: boolean }):
  { ok: true; whatsapp: string } | { ok: false; errores: { campo: string; mensaje: string }[] };
function mensajeConfirmacion(r: { negocio: string; servicio: string; inicio: Date }): string;

// errores.ts — contracts/rpc.md
function mensajeDeError(codigo: string, datos?: Record<string, string>): string;
```
