/** The archive writes names in plain letters. These are the players' own spellings. */
export const SPELLINGS: Record<string, string> = Object.fromEntries(
  [
    "Alex de Minaur",
    "Barbora Krejčíková",
    "Björn Borg",
    "Botic van de Zandschulp",
    "Dalibor Svrčina",
    "Damir Džumhur",
    "Dušan Lajović",
    "Félix Auger-Aliassime",
    "Francisco Cerúndolo",
    "Gaël Monfils",
    "Hamad Međedović",
    "Iga Świątek",
    "Ilie Năstase",
    "Jakub Menšík",
    "Jana Novotná",
    "Jiří Lehečka",
    "João Fonseca",
    "Juan Manuel Cerúndolo",
    "Karolína Muchová",
    "Karolína Plíšková",
    "Kateřina Siniaková",
    "Kristýna Plíšková",
    "Linda Nosková",
    "Lucie Šafářová",
    "Magdaléna Rybáriková",
    "Marie Bouzková",
    "Marin Čilić",
    "Márton Fucsovics",
    "Fábián Marozsán",
    "Markéta Vondroušová",
    "Nikola Bartůňková",
    "Petra Kvitová",
    "Sebastián Báez",
    "Sorana Cîrstea",
    "Tereza Valentová",
    "Tomáš Berdych",
    "Tomáš Macháč",
    "Tomás Martín Etcheverry",
    "Zeynep Sönmez",
  ].map((name) => [plain(name), name]),
);

SPELLINGS[plain("Xin Yu Wang")] = "Xinyu Wang";
SPELLINGS[plain("Felix Auger Aliassime")] = "Félix Auger-Aliassime";

export function plain(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z]+/g, " ")
    .trim();
}

export const spelled = (name: string) => SPELLINGS[plain(name)] ?? name;
