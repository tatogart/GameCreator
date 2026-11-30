import { z } from "zod";
export const ENGINE_VERSION = "0.1.0";
export const kinds = [
  "player",
  "platform",
  "coin",
  "goal",
  "hazard",
  "decoration",
] as const;
const coordinate = z.number().finite().min(-100000).max(100000);
const actionSchema = z.object({
  type: z.enum(["score", "sound", "message"]),
  value: z.number().finite().min(-10000).max(10000).default(1),
  text: z.string().max(200).default(""),
});
export const ruleSchema = z.object({
  event: z.enum(["start", "coin", "win"]),
  actions: z.array(actionSchema).max(50),
});
export const entitySchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  kind: z.enum(kinds),
  x: coordinate,
  y: coordinate,
  width: z.number().min(4).max(5000),
  height: z.number().min(4).max(5000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  visible: z.boolean().default(true),
  speed: z.number().min(0).max(20).default(4),
  jump: z.number().min(0).max(30).default(11),
  doubleJump: z.boolean().default(false),
  moving: z.boolean().default(false),
  range: z.number().min(0).max(1000).default(100),
});
export const sceneSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  entities: z.array(entitySchema).max(2000),
});
export const projectSchema = z
  .object({
    format: z.literal("gamecreator"),
    schemaVersion: z.literal(1),
    engineVersion: z.string().max(30),
    id: z.string().min(1).max(100),
    name: z.string().min(1).max(80),
    modified: z.string().datetime(),
    width: z.number().int().min(320).max(3840),
    height: z.number().int().min(240).max(2160),
    style: z.enum(["forest", "night", "sunset"]),
    startScene: z.string().min(1).max(100),
    scenes: z.array(sceneSchema).min(1).max(50),
    rules: z.array(ruleSchema).max(100),
    blockly: z.string().max(500000).default(""),
  })
  .superRefine((p, ctx) => {
    const ids = new Set<string>();
    for (const scene of p.scenes) {
      if (ids.has(scene.id))
        ctx.addIssue({
          code: "custom",
          message: "Повторяется идентификатор сцены",
        });
      ids.add(scene.id);
      const entities = new Set<string>();
      for (const e of scene.entities) {
        if (entities.has(e.id))
          ctx.addIssue({
            code: "custom",
            message: "Повторяется идентификатор объекта",
          });
        entities.add(e.id);
      }
    }
    if (!ids.has(p.startScene))
      ctx.addIssue({ code: "custom", message: "Не найдена стартовая сцена" });
  });
export type Entity = z.infer<typeof entitySchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type Action = Rule["actions"][number];
export function uid() {
  return crypto.randomUUID();
}
export function entity(kind: Entity["kind"], x = 180, y = 200): Entity {
  const defaults: Record<Entity["kind"], [string, number, number, string]> = {
    player: ["Персонаж", 34, 46, "#b4ed75"],
    platform: ["Платформа", 180, 28, "#478777"],
    coin: ["Монета", 22, 22, "#ffd56b"],
    goal: ["Финиш", 38, 78, "#af9aff"],
    hazard: ["Опасность", 70, 24, "#f27b8b"],
    decoration: ["Декорация", 64, 64, "#6dbaad"],
  };
  const [name, width, height, color] = defaults[kind];
  return {
    id: uid(),
    name,
    kind,
    x,
    y,
    width,
    height,
    color,
    visible: true,
    speed: 4,
    jump: 11,
    doubleJump: false,
    moving: false,
    range: 100,
  };
}
export function createProject(
  name = "Лесное приключение",
  template = "platformer",
  style: Project["style"] = "forest",
  width = 960,
  height = 540,
): Project {
  const floor = height - 48;
  const entities =
    template === "empty"
      ? []
      : [
          entity("player", 90, floor - 50),
          { ...entity("platform", width / 2, height - 16), width, height: 32 },
          entity("platform", width * 0.32, floor - 100),
          entity("platform", width * 0.58, floor - 190),
          { ...entity("platform", width * 0.79, floor - 110), width: 140 },
          entity("coin", width * 0.28, floor - 140),
          entity("coin", width * 0.35, floor - 140),
          entity("coin", width * 0.55, floor - 230),
          entity("coin", width * 0.62, floor - 230),
          entity("coin", width * 0.79, floor - 150),
          entity("goal", width - 80, floor - 40),
        ];
  const sceneId = uid();
  return {
    format: "gamecreator",
    schemaVersion: 1,
    engineVersion: ENGINE_VERSION,
    id: uid(),
    name,
    modified: new Date().toISOString(),
    width,
    height,
    style,
    startScene: sceneId,
    scenes: [
      { id: sceneId, name: "Уровень 1", background: "#132d32", entities },
    ],
    rules: [
      {
        event: "coin",
        actions: [
          { type: "score", value: 1, text: "" },
          { type: "sound", value: 1, text: "" },
        ],
      },
      {
        event: "win",
        actions: [{ type: "message", value: 1, text: "Уровень пройден!" }],
      },
    ],
    blockly: "",
  };
}
export function parseProject(text: string): Project {
  if (text.length > 8_000_000) throw new Error("Проект превышает 8 МБ");
  const result = projectSchema.safeParse(JSON.parse(text));
  if (!result.success)
    throw new Error(
      "Некорректный формат проекта: " + result.error.issues[0].message,
    );
  return result.data;
}
export type Diagnostic = {
  level: "error" | "warning";
  message: string;
  entityId?: string;
};
export function checkProject(p: Project): Diagnostic[] {
  const issues: Diagnostic[] = [];
  for (const scene of p.scenes) {
    const players = scene.entities.filter(
      (e) => e.kind === "player" && e.visible,
    );
    if (players.length !== 1)
      issues.push({
        level: "error",
        message: `${scene.name}: нужен ровно один персонаж (сейчас ${players.length}).`,
      });
    if (!scene.entities.some((e) => e.kind === "platform"))
      issues.push({
        level: "warning",
        message: `${scene.name}: нет платформ — персонаж будет падать.`,
      });
    if (!scene.entities.some((e) => e.kind === "goal"))
      issues.push({
        level: "warning",
        message: `${scene.name}: добавьте финиш для перехода к следующему уровню.`,
      });
    for (const e of scene.entities) {
      if (
        e.x + e.width / 2 < 0 ||
        e.x - e.width / 2 > p.width ||
        e.y + e.height / 2 < 0 ||
        e.y - e.height / 2 > p.height
      )
        issues.push({
          level: "warning",
          message: `${e.name}: объект за пределами игрового экрана.`,
          entityId: e.id,
        });
    }
  }
  return issues;
}
