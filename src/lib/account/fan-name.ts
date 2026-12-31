export const FAN_NAME_RULE = "Use 3 to 20 letters, numbers or underscores.";

// Names that could pass for the site, or for a row the leaderboard writes itself.
const RESERVED = new Set(["you", "model", "the_model", "models_take", "modelstake", "courttake", "court_take", "courttakeai", "courttake_ai", "courttakes", "court_takes", "admin", "moderator", "support"]);

/** What is wrong with a fan name, or undefined when it is fine. */
export function fanNameProblem(name: string): string | undefined {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return FAN_NAME_RULE;
  if (RESERVED.has(name.toLowerCase())) return "That name is taken. Try another.";
}
