/** La hora de aviso de una tarea (`h=` de su marca): digital y destacada. Solo se enseña. */
export function HoraDigital({ hora }: { hora: string }) {
  return (
    <span
      data-hora-aviso
      className="self-start font-mono tabular-nums leading-none py-1 px-3 border-2 border-accent-bright bg-bg-dark text-accent-bright"
    >
      {hora}
    </span>
  );
}
