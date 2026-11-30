import { GameRuntime } from "./runtime";
import { parseProject } from "./model";
const project = parseProject(
  document.getElementById("game-data")!.textContent!,
);
const host = document.getElementById("game")!;
const score = document.getElementById("score")!,
  message = document.getElementById("message")!;
const runtime = new GameRuntime(host, project, {
  onStats: (_fps, n) => (score.textContent = `Монеты: ${n}`),
  onMessage: (text) => (message.textContent = text),
});
void runtime
  .init()
  .catch(
    () =>
      (message.textContent =
        "Не удалось запустить графику. Попробуйте другой браузер с WebGL."),
  );
document.getElementById("restart")!.onclick = () => runtime.restart();
document.getElementById("fullscreen")!.onclick = () => {
  void document.documentElement
    .requestFullscreen()
    .catch(
      () =>
        (message.textContent =
          "Полноэкранный режим недоступен в этом браузере."),
    );
};
for (const element of document.querySelectorAll<HTMLElement>("[data-key]")) {
  element.onpointerdown = (e) => {
    element.setPointerCapture(e.pointerId);
    runtime.setInput(element.dataset.key!, true);
  };
  element.onpointerup = () => runtime.setInput(element.dataset.key!, false);
  element.onpointercancel = () => runtime.setInput(element.dataset.key!, false);
}
window.addEventListener("pagehide", () => runtime.destroy());
