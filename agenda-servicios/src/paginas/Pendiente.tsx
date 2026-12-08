/** Página provisional: cada fase la reemplaza por la pantalla real (contracts/rutas.md). */
export function Pendiente({ titulo }: { titulo: string }) {
  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="text-xl font-bold text-marca-oscuro">{titulo}</h1>
      <p className="mt-2 text-slate-600">Esta pantalla está en construcción.</p>
    </main>
  );
}
