import styles from "./Mark.module.css";

const LABELS = { right: "Right", wrong: "Wrong", void: "Void", pending: "Not finished" };

/** Right is a full green ball with a tick, wrong an empty grey one with a cross, and anything else a dash. */
export function Mark({ result, size = 22 }: { result: keyof typeof LABELS | undefined; size?: number }) {
  const right = result === "right";
  return (
    <svg className={styles.mark} data-result={result ?? "none"} width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={result ? LABELS[result] : "No pick"}>
      {result && <circle cx="12" cy="12" r="10.6" />}
      <path d={right ? "M6.8 12.4l3.6 3.6 6.8-7.6" : result === "wrong" ? "M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2" : result ? "M7.5 12h9" : "M10.5 12h3"} />
    </svg>
  );
}
