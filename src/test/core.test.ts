import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  createProject,
  parseProject,
  checkProject,
  entity,
  projectSchema,
} from "../engine/model";
import { dispatch } from "../engine/flow";
import { readProjects, saveProject, readBackups } from "../storage/projects";
import { exportHTML } from "../engine/export";
describe("project format and diagnostics", () => {
  it("roundtrips a complete template without diagnostics", () => {
    const p = createProject();
    expect(parseProject(JSON.stringify(p))).toEqual(p);
    expect(checkProject(p)).toEqual([]);
  });
  it("rejects unsupported formats, dangerous values and duplicate identities", () => {
    const p = createProject();
    expect(() => parseProject("{")).toThrow();
    expect(() =>
      parseProject(JSON.stringify({ ...p, schemaVersion: 42 })),
    ).toThrow();
    expect(() =>
      parseProject(JSON.stringify({ ...p, width: Infinity })),
    ).toThrow();
    p.scenes[0].entities.push(p.scenes[0].entities[0]);
    expect(projectSchema.safeParse(p).success).toBe(false);
  });
  it("rejects oversized input before parsing", () =>
    expect(() => parseProject(" ".repeat(8_000_001))).toThrow("8 МБ"));
  it("checks every scene and start references", () => {
    const p = createProject();
    p.scenes.push({ ...p.scenes[0], id: "second", entities: [entity("coin")] });
    expect(checkProject(p).some((i) => i.level === "error")).toBe(true);
    expect(
      projectSchema.safeParse({ ...p, startScene: "missing" }).success,
    ).toBe(false);
  });
  it("detects missing and multiple players", () => {
    const p = createProject("Empty", "empty");
    expect(checkProject(p).filter((d) => d.level === "error")).toHaveLength(1);
    p.scenes[0].entities = [entity("player"), entity("player")];
    expect(checkProject(p).filter((d) => d.level === "error")).toHaveLength(1);
  });
});
describe("safe visual rule interpreter", () => {
  it("only runs the matching event in order", () => {
    const calls: string[] = [];
    dispatch(createProject().rules, "coin", {
      addScore: (n) => calls.push(`score:${n}`),
      sound: () => calls.push("sound"),
      message: (t) => calls.push(t),
    });
    expect(calls).toEqual(["score:1", "sound"]);
  });
  it("validates event and action limits", () => {
    const p = createProject();
    expect(
      projectSchema.safeParse({ ...p, rules: [{ event: "eval", actions: [] }] })
        .success,
    ).toBe(false);
    expect(
      projectSchema.safeParse({
        ...p,
        rules: [
          {
            event: "coin",
            actions: Array(51).fill({ type: "sound", value: 1, text: "" }),
          },
        ],
      }).success,
    ).toBe(false);
  });
});
describe("local persistence", () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    });
  });
  it("retains previous saves, newest first, bounded to twelve", () => {
    const p = createProject();
    saveProject(p);
    for (let i = 0; i < 15; i++) saveProject({ ...p, name: `revision ${i}` });
    expect(readProjects()).toHaveLength(1);
    expect(readProjects()[0].name).toBe("revision 14");
    expect(readBackups()).toHaveLength(12);
    expect(readBackups()[0].name).toBe("revision 13");
  });
  it("does not overwrite corrupted storage", () => {
    data.set("gamecreator.projects.v1", "corrupt");
    expect(() => saveProject(createProject())).toThrow();
    expect(data.get("gamecreator.projects.v1")).toBe("corrupt");
  });
  it("propagates disk quota failure", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(() => saveProject(createProject())).toThrow("quota");
  });
});
describe("standalone HTML export", () => {
  it("rejects unplayable games", () =>
    expect(() => exportHTML(createProject("Empty", "empty"))).toThrow(
      "персонаж",
    ));
  it("embeds runtime and project safely, without external network dependencies", () => {
    const p = createProject("</title><script>alert(1)</script>");
    p.rules.push({
      event: "start",
      actions: [
        {
          type: "message",
          value: 1,
          text: "</script><script>alert(2)</script>",
        },
      ],
    });
    const html = exportHTML(p);
    expect(html).toContain("&lt;/title&gt;");
    expect(html).not.toContain("<script>alert(");
    expect(html).toContain("\\u003c/script>");
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html.includes("Blockly.inject")).toBe(false);
    expect(html.includes("monaco-editor")).toBe(false);
    expect(html.includes("node_modules")).toBe(false);
  });
});
