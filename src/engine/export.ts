import licenses from "../generated/licenses.txt?raw";
import runtime from "../generated/runtime.js?raw";
import { checkProject, projectSchema, type Project } from "./model";
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function exportHTML(project: Project) {
  projectSchema.parse(project);
  const errors = checkProject(project).filter((i) => i.level === "error");
  if (errors.length) throw new Error(errors.map((i) => i.message).join("\n"));
  const data = JSON.stringify({ ...project, blockly: "" })
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(project.name)}</title><style>*{box-sizing:border-box}body{margin:0;background:#101c20;color:#e4ebdf;font:15px system-ui;min-height:100vh;display:grid;place-content:center;gap:14px;padding:16px}header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}h1{font-size:20px;margin:0}#game{width:min(96vw,${project.width}px)}canvas{display:block;width:100%;height:auto;border-radius:12px}button{border:1px solid #526158;border-radius:8px;background:#263a36;color:inherit;padding:10px 16px;cursor:pointer;touch-action:none}#message{min-height:24px;color:#c6ef9d}small{color:#9daea3}.touch{display:flex;gap:10px;justify-content:center}@media(pointer:fine){.touch{display:none}}</style></head><body><header><h1>${escape(project.name)}</h1><span id="score">Монеты: 0</span></header><div id="game"></div><div id="message" role="status"></div><div class="touch"><button data-key="ArrowLeft">←</button><button data-key="ArrowRight">→</button><button data-key="Space">Прыжок</button></div><footer><small>← → / A D — движение · Пробел — прыжок</small><button id="restart">Заново</button><button id="fullscreen">На весь экран</button></footer><details style="font-size:10px;opacity:.6"><summary>Лицензии библиотек</summary><pre style="white-space:pre-wrap">${escape(licenses)}</pre></details><script id="game-data" type="application/json">${data}</script><script>${runtime.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}
