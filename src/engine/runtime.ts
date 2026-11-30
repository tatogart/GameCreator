// Pixi's CSP adapter replaces generated functions with interpreters; no unsafe-eval CSP grant.
import "pixi.js/unsafe-eval";
import { Application, Container, Graphics, Text } from "pixi.js";
import Matter from "matter-js";
import { dispatch } from "./flow";
import type { Entity, Project, Scene } from "./model";
export interface RuntimeOptions {
  editing?: boolean;
  low?: boolean;
  muted?: boolean;
  selected?: string;
  onSelect?: (id: string) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onStats?: (fps: number, score: number) => void;
  onMessage?: (text: string) => void;
  grid?: boolean;
}
export class GameRuntime {
  app = new Application();
  private engine = Matter.Engine.create();
  private world = new Container();
  private background = new Container();
  private bodies = new Map<string, Matter.Body>();
  private drawings = new Map<string, Container>();
  private keys = new Set<string>();
  private player?: Entity;
  private scene!: Scene;
  private score = 0;
  private running = true;
  private elapsed = 0;
  private accumulator = 0;
  private jumps = 0;
  private jumpHeld = false;
  private coyote = 0;
  private spawn = { x: 0, y: 0 };
  private dragging?: string;
  private wasDragging = false;
  private ended = false;
  private disposed = false;
  private audio?: AudioContext;
  private particles: { g: Graphics; life: number; vx: number; vy: number }[] =
    [];
  private nextScene = false;
  private frames = 0;
  private lastStats = 0;
  private onResize?: () => void;
  constructor(
    private host: HTMLElement,
    private project: Project,
    private options: RuntimeOptions = {},
  ) {}
  async init() {
    await this.app.init({
      width: this.project.width,
      height: this.project.height,
      background: "#132d32",
      antialias: !this.options.low,
      resolution: 1,
      preference: "webgl",
    });
    if (this.disposed) {
      this.app.destroy(true, { children: true });
      return;
    }
    this.host.appendChild(this.app.canvas);
    this.app.canvas.setAttribute(
      "aria-label",
      this.options.editing ? "Редактор игрового мира" : "Запущенная игра",
    );
    this.app.canvas.style.touchAction = "none";
    this.app.stage.addChild(this.background, this.world);
    this.loadScene(this.project.startScene);
    if (!this.options.editing) {
      window.addEventListener("keydown", this.keyDown);
      window.addEventListener("keyup", this.keyUp);
      window.addEventListener("blur", this.blur);
      Matter.Events.on(this.engine, "collisionStart", this.collision);
      this.fire("start");
    } else {
      this.app.canvas.addEventListener("pointerdown", this.pointerDown);
      window.addEventListener("pointermove", this.pointerMove);
      window.addEventListener("pointerup", this.pointerUp);
    }
    this.app.ticker.add(this.tick);
    this.onResize = () => this.app.resize();
  }
  private loadScene(id: string) {
    this.scene = this.project.scenes.find((s) => s.id === id)!;
    this.world.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.background
      .removeChildren()
      .forEach((c) => c.destroy({ children: true }));
    Matter.Composite.clear(this.engine.world, false);
    this.bodies.clear();
    this.drawings.clear();
    this.particles = [];
    this.ended = false;
    this.nextScene = false;
    this.jumps = 0;
    this.jumpHeld = false;
    this.coyote = 0;
    const { width: w, height: h } = this.project;
    const palettes = {
      forest: [0x132d32, 0x1c4142, 0x285351],
      night: [0x161e39, 0x242c4f, 0x374264],
      sunset: [0x533846, 0x74505b, 0x9a6a6b],
    };
    const colors = palettes[this.project.style];
    this.background.addChild(
      new Graphics().rect(0, 0, w, h).fill(this.scene.background),
    );
    const sun = new Graphics()
      .circle(w * 0.77, h * 0.22, 54)
      .fill({ color: 0xe4eac7, alpha: 0.1 })
      .circle(w * 0.77, h * 0.22, 37)
      .fill({ color: 0xe4eac7, alpha: 0.1 });
    this.background.addChild(sun);
    for (let layer = 0; layer < 2; layer++) {
      const g = new Graphics();
      for (let i = 0; i < 12; i++) {
        const x = (i * w) / 10 - 50;
        const top = h * 0.25 + (i % 3) * 34 + layer * 90;
        g.moveTo(x, h)
          .lineTo(x, top + 85)
          .lineTo(x + 35, top)
          .lineTo(x + 70, top + 85)
          .lineTo(x + 70, h)
          .fill({ color: colors[layer + 1], alpha: 0.7 });
      }
      this.background.addChild(g);
    }
    if (this.options.editing && this.options.grid) {
      const grid = new Graphics();
      for (let x = 0; x < w; x += 20) grid.moveTo(x, 0).lineTo(x, h);
      for (let y = 0; y < h; y += 20) grid.moveTo(0, y).lineTo(w, y);
      grid.stroke({ color: 0xffffff, alpha: 0.07, width: 1 });
      this.background.addChild(grid);
    }
    for (const e of this.scene.entities) {
      if (!e.visible) continue;
      const visual = this.draw(e);
      visual.position.set(e.x, e.y);
      this.world.addChild(visual);
      this.drawings.set(e.id, visual);
      if (e.kind === "player") {
        this.player = e;
        this.spawn = { x: e.x, y: e.y };
      }
      if (!this.options.editing && e.kind !== "decoration") {
        const body = Matter.Bodies.rectangle(e.x, e.y, e.width, e.height, {
          label: e.id,
          isStatic: e.kind !== "player",
          isSensor: ["coin", "goal", "hazard"].includes(e.kind),
          friction: 0,
          frictionAir: 0.01,
          restitution: 0,
          inertia: Infinity,
        });
        this.bodies.set(e.id, body);
        Matter.Composite.add(this.engine.world, body);
      }
    }
    this.engine.gravity.y = 1.25;
  }
  private draw(e: Entity) {
    const c = new Container(),
      g = new Graphics();
    const w = e.width,
      h = e.height,
      color = parseInt(e.color.slice(1), 16);
    if (e.kind === "coin") {
      g.circle(0, 0, w / 2 + 4)
        .fill({ color, alpha: 0.12 })
        .circle(0, 0, w / 2)
        .fill(color)
        .circle(0, 0, w / 2 - 4)
        .stroke({ color: 0xffffff, alpha: 0.45, width: 1.5 });
      g.moveTo(0, -4).lineTo(0, 4).stroke({ color: 0x8a672b, width: 2 });
    } else if (e.kind === "player") {
      g.roundRect(-w / 2 + 3, -h / 2 + 7, w - 6, h - 7, 9).fill(0x1c3438);
      g.roundRect(-w / 2, -h / 2, w, h - 6, 9).fill(color);
      g.roundRect(-w / 2 + 5, -h / 2 + 9, w - 10, 16, 5).fill(0x243e42);
      g.circle(-5, -h / 2 + 17, 2)
        .fill(0xffffff)
        .circle(5, -h / 2 + 17, 2)
        .fill(0xffffff);
      g.roundRect(-w / 2, h / 2 - 9, 12, 9, 3)
        .fill(0x24454a)
        .roundRect(w / 2 - 12, h / 2 - 9, 12, 9, 3)
        .fill(0x24454a);
    } else if (e.kind === "platform") {
      g.roundRect(-w / 2, -h / 2, w, h, 5).fill(0x244747);
      g.roundRect(-w / 2, -h / 2, w, 7, 3).fill(color);
      for (let x = -w / 2 + 12; x < w / 2; x += 24)
        g.circle(x, 4, 1.3).fill({ color: 0xa4ce9a, alpha: 0.25 });
    } else if (e.kind === "goal") {
      g.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, w / 2)
        .fill({ color, alpha: 0.1 })
        .roundRect(-w / 2, -h / 2, w, h, w / 2)
        .stroke({ color, width: 4 })
        .roundRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14, w / 2)
        .fill({ color, alpha: 0.3 });
    } else if (e.kind === "hazard") {
      for (let x = -w / 2; x < w / 2; x += 18)
        g.moveTo(x, h / 2)
          .lineTo(x + 9, -h / 2)
          .lineTo(x + 18, h / 2)
          .fill(color);
    } else {
      g.roundRect(-w / 2, -h / 2, w, h, 12).fill({ color, alpha: 0.65 });
    }
    c.addChild(g);
    if (this.options.editing && e.id === this.options.selected) {
      c.addChild(
        new Graphics()
          .rect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10)
          .stroke({ color: 0xc7f79c, width: 1.5 }),
      );
      for (const [x, y] of [
        [-w / 2 - 5, -h / 2 - 5],
        [w / 2 + 5, h / 2 + 5],
      ])
        c.addChild(new Graphics().rect(x - 3, y - 3, 6, 6).fill(0xc7f79c));
    }
    return c;
  }
  private position(event: PointerEvent) {
    const r = this.app.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - r.left) * this.project.width) / r.width,
      y: ((event.clientY - r.top) * this.project.height) / r.height,
    };
  }
  private pointerDown = (event: PointerEvent) => {
    const p = this.position(event);
    const e = [...this.scene.entities]
      .reverse()
      .find(
        (e) =>
          e.visible &&
          Math.abs(p.x - e.x) < e.width / 2 + 5 &&
          Math.abs(p.y - e.y) < e.height / 2 + 5,
      );
    if (e) {
      this.dragging = e.id;
      this.wasDragging = false;
      this.options.onSelect?.(e.id);
    }
  };
  private pointerMove = (event: PointerEvent) => {
    if (!this.dragging) return;
    const p = this.position(event);
    const g = this.drawings.get(this.dragging);
    if (g) {
      g.position.set(p.x, p.y);
      this.wasDragging = true;
    }
  };
  private pointerUp = () => {
    if (this.dragging && this.wasDragging) {
      const p = this.drawings.get(this.dragging)!.position;
      this.options.onMove?.(this.dragging, p.x, p.y);
    }
    this.dragging = undefined;
  };
  private keyDown = (e: KeyboardEvent) => {
    if (
      (e.target as HTMLElement)?.matches(
        "input,textarea,[contenteditable=true]",
      )
    )
      return;
    if (["Space", "ArrowLeft", "ArrowRight", "ArrowUp"].includes(e.code))
      e.preventDefault();
    this.keys.add(e.code);
    if (e.code === "KeyR") this.restart();
  };
  private keyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private blur = () => this.keys.clear();
  select(id?: string) {
    if (!this.options.editing) return;
    this.options.selected = id;
    for (const e of this.scene?.entities ?? []) {
      const old = this.drawings.get(e.id);
      if (!old) continue;
      const replacement = this.draw(e);
      replacement.position.copyFrom(old.position);
      const index = this.world.getChildIndex(old);
      this.world.removeChild(old);
      old.destroy({ children: true });
      this.world.addChildAt(replacement, index);
      this.drawings.set(e.id, replacement);
    }
  }
  setInput(key: string, pressed: boolean) {
    if (pressed) this.keys.add(key);
    else this.keys.delete(key);
  }
  setPaused(paused: boolean) {
    this.running = !paused;
    this.keys.clear();
  }
  private fire(event: "start" | "coin" | "win") {
    dispatch(this.project.rules, event, {
      addScore: (n) => (this.score += n),
      sound: () => this.beep(),
      message: (t) => this.options.onMessage?.(t),
    });
  }
  private beep() {
    if (this.options.muted) return;
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume();
      const oscillator = this.audio.createOscillator(),
        gain = this.audio.createGain();
      oscillator.connect(gain);
      gain.connect(this.audio.destination);
      oscillator.frequency.setValueAtTime(660, this.audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(
        1000,
        this.audio.currentTime + 0.08,
      );
      gain.gain.setValueAtTime(0.06, this.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        this.audio.currentTime + 0.13,
      );
      oscillator.start();
      oscillator.stop(this.audio.currentTime + 0.15);
    } catch {
      /* Audio is optional when an audio device is unavailable. */
    }
  }
  private collision = (event: Matter.IEventCollision<Matter.Engine>) => {
    if (this.ended || !this.player) return;
    const playerId = this.player.id;
    for (const pair of event.pairs) {
      const other =
        pair.bodyA.label === playerId
          ? pair.bodyB
          : pair.bodyB.label === playerId
            ? pair.bodyA
            : null;
      if (!other) continue;
      const e = this.scene.entities.find((e) => e.id === other.label);
      if (!e) continue;
      if (e.kind === "coin" && this.bodies.has(e.id)) {
        this.fire("coin");
        this.burst(e.x, e.y, e.color);
        Matter.Composite.remove(this.engine.world, other);
        this.bodies.delete(e.id);
        this.drawings.get(e.id)!.visible = false;
      }
      if (e.kind === "hazard") {
        this.respawn();
      }
      if (e.kind === "goal" && !this.ended) {
        this.ended = true;
        this.fire("win");
        const index = this.project.scenes.findIndex(
          (s) => s.id === this.scene.id,
        );
        if (index < this.project.scenes.length - 1) this.nextScene = true;
        else
          this.options.onMessage?.(
            "Уровень пройден! Нажмите R, чтобы сыграть снова.",
          );
      }
    }
  };
  private burst(x: number, y: number, color: string) {
    if (this.options.low) return;
    for (let i = 0; i < 10; i++) {
      const g = new Graphics().circle(0, 0, 2).fill(color);
      g.position.set(x, y);
      this.world.addChild(g);
      this.particles.push({
        g,
        life: 1,
        vx: Math.cos(i) * 2,
        vy: Math.sin(i) * 2,
      });
    }
  }
  private grounded(body: Matter.Body) {
    return [...this.bodies.entries()].some(([id, b]) => {
      const e = this.scene.entities.find((e) => e.id === id);
      return (
        e?.kind === "platform" &&
        body.bounds.max.x > b.bounds.min.x + 3 &&
        body.bounds.min.x < b.bounds.max.x - 3 &&
        Math.abs(body.bounds.max.y - b.bounds.min.y) < 6 &&
        body.velocity.y >= -0.5
      );
    });
  }
  private respawn() {
    if (!this.player) return;
    const body = this.bodies.get(this.player.id);
    if (body) {
      Matter.Body.setPosition(body, this.spawn);
      Matter.Body.setVelocity(body, { x: 0, y: 0 });
      this.jumps = 0;
    }
  }
  restart() {
    this.score = 0;
    this.loadScene(this.project.startScene);
    this.options.onMessage?.("");
    this.fire("start");
  }
  private tick = () => {
    if (this.disposed || this.options.editing || !this.running) return;
    const dt = Math.min(this.app.ticker.deltaMS, 100);
    this.elapsed += dt;
    this.accumulator += dt;
    if (this.nextScene) {
      const index = this.project.scenes.findIndex(
        (s) => s.id === this.scene.id,
      );
      this.loadScene(this.project.scenes[index + 1].id);
      this.options.onMessage?.("");
      this.fire("start");
    }
    while (this.accumulator >= 1000 / 60) {
      this.step();
      this.accumulator -= 1000 / 60;
    }
    for (const [id, g] of this.drawings) {
      const body = this.bodies.get(id);
      if (body) {
        g.position.set(body.position.x, body.position.y);
        const e = this.scene.entities.find((e) => e.id === id);
        if (e?.kind === "coin")
          g.y += Math.sin(this.elapsed / 250 + body.position.x) * 3;
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt / 500;
      p.g.x += (p.vx * dt) / 16;
      p.g.y += (p.vy * dt) / 16;
      p.g.alpha = Math.max(0, p.life);
      if (p.life <= 0) {
        p.g.destroy();
        this.particles.splice(i, 1);
      }
    }
    this.frames++;
    if (this.elapsed - this.lastStats > 500) {
      this.options.onStats?.(
        Math.round((this.frames * 1000) / (this.elapsed - this.lastStats)),
        this.score,
      );
      this.frames = 0;
      this.lastStats = this.elapsed;
    }
  };
  private step() {
    const body = this.player && this.bodies.get(this.player.id);
    if (body && !this.ended) {
      const grounded = this.grounded(body);
      if (grounded) {
        this.jumps = 0;
        this.coyote = 6;
      } else this.coyote--;
      const direction =
        Number(this.keys.has("KeyD") || this.keys.has("ArrowRight")) -
        Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
      Matter.Body.setVelocity(body, {
        x: direction * this.player!.speed,
        y: body.velocity.y,
      });
      const jump =
        this.keys.has("Space") ||
        this.keys.has("ArrowUp") ||
        this.keys.has("KeyW");
      if (
        jump &&
        !this.jumpHeld &&
        (this.coyote > 0 || (this.player!.doubleJump && this.jumps < 2))
      ) {
        Matter.Body.setVelocity(body, {
          x: body.velocity.x,
          y: -this.player!.jump,
        });
        this.jumps++;
        this.coyote = 0;
      }
      this.jumpHeld = jump;
      if (
        body.position.y > this.project.height + 100 ||
        body.position.x < -100 ||
        body.position.x > this.project.width + 100
      )
        this.respawn();
    }
    for (const e of this.scene.entities) {
      if (e.kind === "platform" && e.moving) {
        const b = this.bodies.get(e.id);
        if (b)
          Matter.Body.setPosition(b, {
            x: e.x + Math.sin(this.elapsed / 1000) * e.range,
            y: e.y,
          });
      }
    }
    Matter.Engine.update(this.engine, 1000 / 60);
  }
  destroy() {
    this.disposed = true;
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.blur);
    window.removeEventListener("pointermove", this.pointerMove);
    window.removeEventListener("pointerup", this.pointerUp);
    Matter.Events.off(this.engine, "collisionStart", this.collision);
    Matter.Engine.clear(this.engine);
    void this.audio?.close();
    if (this.app.renderer) this.app.destroy(true, { children: true });
  }
}
