import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function create(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Создать игру", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox")
    .first()
    .fill("Тестовая игра");
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page
    .getByRole("button", { name: "Начать создание", exact: true })
    .click();
  await expect(page.locator("canvas")).toBeVisible();
  await page.screenshot({ path: "/tmp/gamecreator-studio.png" });
}
test("create, edit, undo, play, save, reopen and export an offline game", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await create(page);
  await page.getByRole("button", { name: "Персонаж", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Сила прыжка" })).toBeVisible();
  await page.getByRole("spinbutton", { name: "X", exact: true }).fill("160");
  await expect(
    page.getByRole("spinbutton", { name: "X", exact: true }),
  ).toHaveValue("160");
  await page.getByRole("button", { name: "Отменить", exact: true }).click();
  await expect(
    page.getByRole("spinbutton", { name: "X", exact: true }),
  ).toHaveValue("90");
  await page
    .getByRole("button", { name: "Монета Добавить в мир", exact: true })
    .click();
  await expect(page.locator(".object-list>button")).toHaveCount(12);
  await page
    .getByRole("button", { name: "Сохранить · Ctrl+S", exact: true })
    .click();
  await page.getByRole("button", { name: "Запустить", exact: true }).click();
  await expect(page.locator(".game-hud")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await expect(page.locator(".paused-overlay")).toBeVisible();
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.getByRole("button", { name: "Остановить", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Экспорт HTML5", exact: true })
    .click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const html = await readFile(path!, "utf8");
  expect(html).toContain("Тестовая игра");
  const offlineContext = await browser.newContext({ offline: true });
  const standalone = await offlineContext.newPage();
  const remote: string[] = [];
  standalone.on("request", (req) => {
    if (req.url().startsWith("http")) remote.push(req.url());
  });
  await standalone.setContent(html);
  await expect(standalone.locator("canvas")).toBeVisible();
  await expect(standalone.locator("#message")).not.toContainText("Не удалось");
  await standalone.getByRole("button", { name: "Заново", exact: true }).click();
  expect(remote).toEqual([]);
  await offlineContext.close();
  await page.getByRole("button", { name: "Мои проекты", exact: true }).click();
  await page.reload();
  await expect(page.locator(".project-card")).toHaveCount(1);
  await page.locator(".project-card").click();
  await expect(page.locator(".object-list>button")).toHaveCount(12);
  expect(errors).toEqual([]);
});
test("visual flow, advanced JSON, scenes and settings are functional", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await create(page);
  await page
    .getByRole("combobox", { name: "Режим редактора" })
    .selectOption("creator");
  await page
    .getByRole("button", { name: "Логика", exact: true })
    .first()
    .click();
  await expect(page.locator(".blocklySvg")).toBeVisible();
  await expect(
    page.locator(".blocklyText").filter({ hasText: "собрана монета" }).first(),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Режим редактора" })
    .selectOption("pro");
  await expect(page.locator(".monaco-editor")).toBeVisible({ timeout: 20000 });
  await page
    .getByRole("combobox", { name: "Режим редактора" })
    .selectOption("beginner");
  await page
    .getByRole("button", { name: "Добавить сцену", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Сцены" }).locator("option"),
  ).toHaveCount(2);
  await page
    .getByRole("button", { name: "Сделать стартовой", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Сохранить · Ctrl+S", exact: true })
    .click();
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await page.getByLabel("Тема оформления").selectOption("light");
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(errors).toEqual([]);
});
test("rejects broken projects and blocks unplayable exports", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"format":"bad"}'),
  });
  await expect(page.getByRole("alert")).toContainText("Некорректный формат");
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await create(page);
  await page.getByRole("button", { name: "Персонаж", exact: true }).click();
  await page
    .getByRole("button", { name: "Удалить объект", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Экспорт HTML5", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "нужен ровно один персонаж",
  );
});
test("runtime applies collision rules and real keyboard physics", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    // Exercise the runtime directly with deterministic scene geometry, independently of editor UI.
    const model = await import("/src/engine/model.ts" as string);
    const { GameRuntime } = await import("/src/engine/runtime.ts" as string);
    const p = model.createProject();
    p.scenes[0].entities = [
      model.entity("player", 90, 440),
      { ...model.entity("platform", 480, 524), width: 960, height: 32 },
      model.entity("coin", 90, 440),
      model.entity("goal", 870, 460),
    ];
    const host = document.createElement("div");
    document.body.append(host);
    let score = 0;
    const runtime = new GameRuntime(host, p, {
      onStats: (_fps: number, n: number) => (score = n),
      muted: true,
    });
    await runtime.init();
    await new Promise((r) => setTimeout(r, 650));
    const body = runtime.bodies.get(p.scenes[0].entities[0].id);
    const startX = body.position.x;
    runtime.setInput("ArrowRight", true);
    await new Promise((r) => setTimeout(r, 300));
    runtime.setInput("ArrowRight", false);
    const moved = body.position.x - startX;
    const groundY = body.position.y;
    runtime.setInput("Space", true);
    await new Promise((r) => setTimeout(r, 120));
    const jumped = groundY - body.position.y;
    runtime.setInput("Space", false);
    runtime.setPaused(true);
    const pausedX = body.position.x;
    runtime.setInput("ArrowRight", true);
    await new Promise((r) => setTimeout(r, 150));
    const stayed = Math.abs(body.position.x - pausedX) < 0.01;
    runtime.destroy();
    host.remove();
    return { score, moved, jumped, stayed };
  });
  expect(result.score).toBe(1);
  expect(result.moved).toBeGreaterThan(30);
  expect(result.jumped).toBeGreaterThan(10);
  expect(result.stayed).toBe(true);
});
