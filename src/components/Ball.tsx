/** The tennis ball that marks a pick, a followed player or a day with picks. Decoration only: say it in words too. */
export function Ball({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ display: "block", flex: "none" }}>
      <circle cx="12" cy="12" r="10.6" fill="var(--lime)" stroke="var(--on-lime)" strokeWidth="1.6" />
      <path d="M5 4.4c4.2 4 4.2 11.2 0 15.2M19 4.4c-4.2 4-4.2 11.2 0 15.2" fill="none" stroke="var(--on-lime)" strokeWidth="1.5" />
    </svg>
  );
}
