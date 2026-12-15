/** A green dot that pings to draw the eye. It holds still for people who ask for reduced motion. */
export function PulseDot() {
  return (
    <span className="relative flex size-2.5 shrink-0" data-testid="pulse-dot" aria-hidden>
      <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
      <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
    </span>
  );
}
