/** Aviso de privacidad (Ley 1581 de 2012, FR-019, FR-032, FR-033). Texto base del piloto. */
export default function PaginaPrivacidad() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4 text-marca-oscuro">
      <h1 className="text-2xl font-bold">Aviso de privacidad</h1>

      <section>
        <h2 className="font-semibold">Qué datos pedimos</h2>
        <p>Solo tu nombre y tu número de WhatsApp.</p>
      </section>

      <section>
        <h2 className="font-semibold">Para qué se usan</h2>
        <p>
          Para agendar tu cita y para que el negocio te escriba por WhatsApp para confirmarla o recordártela. No se
          usan para publicidad ni se venden a nadie.
        </p>
      </section>

      <section>
        <h2 className="font-semibold">Quién es responsable</h2>
        <p>
          El negocio donde reservas es el responsable de tus datos. Negocio al Clic es el encargado: guarda los datos
          por cuenta del negocio y solo para prestar el servicio de agenda.
        </p>
      </section>

      <section>
        <h2 className="font-semibold">Cuánto tiempo se guardan</h2>
        <p>Tu nombre y tu WhatsApp se borran automáticamente 6 meses después de tu última cita en ese negocio.</p>
      </section>

      <section>
        <h2 className="font-semibold">Tus derechos</h2>
        <p>
          Puedes conocer, actualizar o pedir que se borren tus datos en cualquier momento. Para pedir el borrado,
          escríbele al negocio; él puede borrarlos de inmediato desde su agenda.
        </p>
      </section>

      <p className="text-sm text-slate-600">Ley 1581 de 2012 de protección de datos personales (Colombia).</p>
    </main>
  );
}
