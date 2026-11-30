import { parseProject, type Project } from "../engine/model";
const KEY = "gamecreator.projects.v1",
  BACKUPS = "gamecreator.backups.v1";
export function readProjects(): Project[] {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  const items: unknown = JSON.parse(raw);
  if (!Array.isArray(items))
    throw new Error(
      "Повреждён список проектов. Импортируйте резервную копию JSON.",
    );
  return items.map((p) => parseProject(JSON.stringify(p)));
}
export function saveProject(project: Project) {
  const p = { ...project, modified: new Date().toISOString() };
  const list = readProjects();
  const previous = list.find((item) => item.id === p.id);
  if (previous) {
    const all = readBackups();
    all.unshift(previous);
    localStorage.setItem(BACKUPS, JSON.stringify(all.slice(0, 12)));
  }
  localStorage.setItem(
    KEY,
    JSON.stringify(
      [p, ...list.filter((item) => item.id !== p.id)].slice(0, 30),
    ),
  );
  return p;
}
export function readBackups(): Project[] {
  const raw = localStorage.getItem(BACKUPS);
  if (!raw) return [];
  const items: unknown = JSON.parse(raw);
  if (!Array.isArray(items))
    throw new Error("Повреждён список резервных копий");
  return items.map((p) => parseProject(JSON.stringify(p)));
}
export function download(
  name: string,
  text: string,
  type = "application/json",
) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
