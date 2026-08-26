export function SiteFooter() {
  return (
    <footer className="mt-24 border-t-2 border-ink">
      <div className="mx-auto max-w-[1180px] px-6 py-6 flex flex-wrap gap-x-8 gap-y-2 justify-between eyebrow text-muted">
        <span>Cartera Design</span>
        <span className="normal-case tracking-normal text-[12.5px] max-w-[62ch]">
          Esta aplicación implementa criterios publicados por terceros sobre datos de terceros.
          Ni los criterios ni los datos son infalibles, y ninguno de los inversores citados ha
          avalado esta implementación. <strong className="text-ink">No es asesoramiento
          financiero.</strong>
        </span>
      </div>
    </footer>
  );
}
