import {
  useState,
  useEffect,
  useRef,
  lazy,
  Suspense,
  type ReactNode,
} from "react";
import {
  Sparkles,
  FolderOpen,
  Plus,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Play,
  Pause,
  Square,
  Save,
  Undo2,
  Redo2,
  Download,
  Settings2,
  BookOpen,
  GraduationCap,
  Boxes,
  History,
  Search,
  Star,
  Trash2,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  X,
  Grid2X2,
  Layers,
  MousePointer2,
  Mountain,
  Coins,
  Flag,
  UserRound,
  Hexagon,
  Code2,
  Workflow,
  PanelLeft,
  PanelRight,
  HelpCircle,
  Terminal,
  Volume2,
  ShieldCheck,
  Gamepad2,
  Sun,
  Moon,
  SlidersHorizontal,
  Maximize2,
  Keyboard,
  Palette,
} from "lucide-react";
import { t, type TextKey } from "./i18n/ru";
import {
  createProject,
  entity,
  uid,
  parseProject,
  checkProject,
  projectSchema,
  type Project,
  type Entity,
  type Rule,
  ENGINE_VERSION,
} from "./engine/model";
import {
  readProjects,
  saveProject,
  readBackups,
  download,
} from "./storage/projects";
import { World } from "./editor/World";
import { Landscape } from "./editor/Art";
const FlowEditor = lazy(() => import("./editor/FlowEditor"));
const CodeEditor = lazy(() => import("./editor/CodeEditor"));
type Mode = "beginner" | "creator" | "pro";
type Page =
  "projects" | "templates" | "academy" | "assets" | "backups" | "docs";
type Tab = "assets" | "logic" | "console" | "academy" | "help";
type Settings = {
  theme: "dark" | "light";
  accent: string;
  low: boolean;
  muted: boolean;
  left: boolean;
  right: boolean;
  bottom: boolean;
  swapped: boolean;
  leftSize: number;
  rightSize: number;
  bottomSize: number;
};
const defaults: Settings = {
  theme: "dark",
  accent: "#c5efa0",
  low: false,
  muted: false,
  left: true,
  right: true,
  bottom: true,
  swapped: false,
  leftSize: 224,
  rightSize: 272,
  bottomSize: 260,
};
function loadSettings(): Settings {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("gc.settings") || "{}"),
    };
  } catch {
    return defaults;
  }
}
function IconButton({
  label,
  children,
  onClick,
  disabled = false,
  active = false,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      className={"icon-button " + (active ? "active" : "")}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const els = ref.current?.querySelectorAll<HTMLElement>(
          'button,input,select,textarea,[tabindex="0"]',
        );
        if (!els?.length) return;
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={"modal " + (wide ? "wide" : "")}
      >
        <div className="modal-title">
          <h2>{title}</h2>
          <IconButton label={t("close")} onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}
const kindIcons = {
  player: UserRound,
  platform: Mountain,
  coin: Coins,
  goal: Flag,
  hazard: AlertTriangle,
  decoration: Hexagon,
};
const lessons: TextKey[] = [
  "lesson1",
  "lesson2",
  "lesson3",
  "lesson4",
  "lesson5",
  "lesson6",
  "lesson7",
];
const instructions = [
  "Выберите персонажа на игровом поле или в списке объектов.",
  "Добавьте второго персонажа через библиотеку, затем удалите его. В игровой сцене должен остаться один персонаж.",
  "Выберите персонажа и измените силу прыжка в свойствах.",
  "Добавьте монету из библиотеки ресурсов.",
  "Нажмите «Запустить». Управляйте персонажем стрелками и прыгайте пробелом.",
  "Остановите игру и нажмите «Сохранить».",
  "Нажмите «Экспорт HTML5». Откройте скачанный файл в браузере — игра работает самостоятельно.",
];
export default function App() {
  const [project, setProject] = useState<Project | null>(null),
    [projects, setProjects] = useState<Project[]>([]),
    [sceneId, setSceneId] = useState(""),
    [selected, setSelected] = useState<string>(),
    [page, setPage] = useState<Page>("projects");
  const [mode, setMode] = useState<Mode>("beginner"),
    [tab, setTab] = useState<Tab>("assets"),
    [settings, setSettings] = useState<Settings>(loadSettings),
    [settingsOpen, setSettingsOpen] = useState(false),
    [wizard, setWizard] = useState(false),
    [wizardStep, setWizardStep] = useState(0);
  const [name, setName] = useState("Моя первая игра"),
    [template, setTemplate] = useState("platformer"),
    [style, setStyle] = useState<Project["style"]>("forest"),
    [resolution, setResolution] = useState("960x540");
  const [playing, setPlaying] = useState(false),
    [paused, setPaused] = useState(false),
    [grid, setGrid] = useState(true),
    [dirty, setDirty] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [gameMessage, setGameMessage] = useState(""),
    [stats, setStats] = useState({ fps: 0, score: 0 });
  const [search, setSearch] = useState(""),
    [assetSearch, setAssetSearch] = useState(""),
    [favorites, setFavorites] = useState<string[]>(() => {
      try {
        return JSON.parse(localStorage.getItem("gc.favorites") || "[]");
      } catch {
        return [];
      }
    }),
    [onlyFavorites, setOnlyFavorites] = useState(false);
  const [lesson, setLesson] = useState(() =>
      Number(localStorage.getItem("gc.lesson") || 0),
    ),
    [lessonFlags, setLessonFlags] = useState<Record<string, boolean>>({}),
    [backups, setBackups] = useState<Project[]>([]);
  const [flowRevision, setFlowRevision] = useState(0);
  const undo = useRef<Project[]>([]),
    redo = useRef<Project[]>([]),
    file = useRef<HTMLInputElement>(null),
    latest = useRef({ project, dirty });
  latest.current = { project, dirty };
  const selectionRef = useRef(selected);
  selectionRef.current = selected;
  const scene =
      project?.scenes.find((s) => s.id === sceneId) ?? project?.scenes[0],
    object = scene?.entities.find((e) => e.id === selected);
  const diagnostics = project ? checkProject(project) : [];
  function notify(text: string) {
    setNotice(text);
  }
  function fail(e: unknown) {
    setError(e instanceof Error ? e.message : String(e));
  }
  function refresh() {
    try {
      setProjects(readProjects());
      setBackups(readBackups());
    } catch (e) {
      fail(e);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    localStorage.setItem("gc.settings", JSON.stringify(settings));
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.setProperty("--accent", settings.accent);
  }, [settings]);
  useEffect(() => {
    localStorage.setItem("gc.favorites", JSON.stringify(favorites));
  }, [favorites]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const timer = setInterval(() => {
      const { project: p, dirty: d } = latest.current;
      if (p && d) {
        try {
          saveProject(p);
          setDirty(false);
          refresh();
          notify(t("saved"));
        } catch (e) {
          fail(e);
        }
      }
    }, 20000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const handle = (e: BeforeUnloadEvent) => {
      if (latest.current.dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", handle);
    return () => window.removeEventListener("beforeunload", handle);
  }, []);
  function commit(next: Project) {
    const result = projectSchema.safeParse(next);
    if (!result.success) {
      fail(
        new Error("Недопустимое значение: " + result.error.issues[0].message),
      );
      return;
    }
    if (project) {
      undo.current.push(project);
      undo.current = undo.current.slice(-60);
    }
    redo.current = [];
    setProject(result.data);
    setDirty(true);
  }
  function open(p: Project) {
    if (latest.current.project && latest.current.dirty) {
      try {
        saveProject(latest.current.project);
      } catch (e) {
        fail(e);
        return;
      }
    }
    setProject(p);
    setSceneId(p.startScene);
    setSelected(undefined);
    setPlaying(false);
    setPaused(false);
    setDirty(false);
    undo.current = [];
    redo.current = [];
    setGameMessage("");
  }
  function select(id: string) {
    setSelected(id);
    setLessonFlags((f) => ({ ...f, selected: true }));
  }
  function updateObject(patch: Partial<Entity>) {
    if (!project || !scene || !object) return;
    commit({
      ...project,
      scenes: project.scenes.map((s) =>
        s.id === scene.id
          ? {
              ...s,
              entities: s.entities.map((e) =>
                e.id === object.id ? { ...e, ...patch } : e,
              ),
            }
          : s,
      ),
    });
    if ("jump" in patch) setLessonFlags((f) => ({ ...f, jump: true }));
  }
  function add(kind: Entity["kind"]) {
    if (!project || !scene || playing) return;
    const item = entity(
      kind,
      Math.round(project.width / 2),
      Math.round(project.height / 2),
    );
    commit({
      ...project,
      scenes: project.scenes.map((s) =>
        s.id === scene.id ? { ...s, entities: [...s.entities, item] } : s,
      ),
    });
    select(item.id);
    setLessonFlags((f) => ({ ...f, [kind]: true }));
  }
  function removeObject() {
    if (!project || !scene || !object || playing) return;
    commit({
      ...project,
      scenes: project.scenes.map((s) =>
        s.id === scene.id
          ? { ...s, entities: s.entities.filter((e) => e.id !== object.id) }
          : s,
      ),
    });
    setSelected(undefined);
    setLessonFlags((f) => ({ ...f, deleted: true }));
  }
  function duplicate() {
    if (!project || !scene || !object || playing) return;
    const copy = {
      ...object,
      id: uid(),
      name: object.name + " — копия",
      x: object.x + 20,
      y: object.y + 20,
    };
    commit({
      ...project,
      scenes: project.scenes.map((s) =>
        s.id === scene.id ? { ...s, entities: [...s.entities, copy] } : s,
      ),
    });
    select(copy.id);
  }
  function save() {
    if (!project) return;
    try {
      saveProject(project);
      setDirty(false);
      refresh();
      notify(t("saved"));
      setLessonFlags((f) => ({ ...f, saved: true }));
    } catch (e) {
      fail(e);
    }
  }
  async function saveFile(content: string, type: "json" | "html") {
    if (window.desktop) return window.desktop.saveFile(content, type);
    download(
      (project?.name || "GameCreator").replace(/[^\p{L}\p{N}\s_-]/gu, "") +
        "." +
        type,
      content,
      type === "html" ? "text/html" : "application/json",
    );
    return true;
  }
  async function exportGame() {
    if (!project) return;
    try {
      const { exportHTML } = await import("./engine/export");
      const html = exportHTML(project);
      const saved = await saveFile(html, "html");
      if (saved) {
        notify(t("exported"));
        setLessonFlags((f) => ({ ...f, exported: true }));
      }
    } catch (e) {
      fail(e);
      setTab("console");
    }
  }
  async function importProject() {
    if (window.desktop) {
      try {
        const text = await window.desktop.openProject();
        if (text) {
          const p = parseProject(text);
          saveProject(p);
          refresh();
          open(p);
        }
      } catch (e) {
        fail(e);
      }
    } else file.current?.click();
  }
  function run() {
    if (!project) return;
    if (diagnostics.some((d) => d.level === "error")) {
      setTab("console");
      setSettings((s) => ({ ...s, bottom: true }));
      fail(new Error("Исправьте ошибки проверки перед запуском."));
      return;
    }
    setPlaying(true);
    setPaused(false);
    setGameMessage("");
    setLessonFlags((f) => ({ ...f, played: true }));
  }
  function goBack() {
    if (project && dirty) {
      try {
        saveProject(project);
      } catch (e) {
        fail(e);
        return;
      }
    }
    setProject(null);
    setDirty(false);
    setPlaying(false);
    refresh();
  }
  function travel(forward: boolean) {
    if (!project || playing) return;
    const source = forward ? redo : undo,
      target = forward ? undo : redo;
    const next = source.current.pop();
    if (next) {
      target.current.push(project);
      setProject(next);
      setFlowRevision((r) => r + 1);
      if (!next.scenes.some((s) => s.id === sceneId))
        setSceneId(next.startScene);
      setDirty(true);
    }
  }
  const commands = useRef({ save, travel, removeObject, duplicate, run });
  commands.current = { save, travel, removeObject, duplicate, run };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        commands.current.save();
      }
      if (
        (e.target as HTMLElement)?.closest(
          "input,textarea,[contenteditable=true],.blocklyWidgetDiv,.monaco-editor",
        )
      )
        return;
      if (e.ctrlKey || e.metaKey) {
        if (e.code === "KeyZ") {
          e.preventDefault();
          commands.current.travel(e.shiftKey);
        }
        if (e.code === "KeyY") {
          e.preventDefault();
          commands.current.travel(true);
        }
        if (e.code === "KeyD") {
          e.preventDefault();
          commands.current.duplicate();
        }
      }
      if (e.code === "Delete") commands.current.removeObject();
      if (e.code === "F5") {
        e.preventDefault();
        commands.current.run();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  const completed = [
    !!lessonFlags.selected,
    !!lessonFlags.player &&
      !!lessonFlags.deleted &&
      scene?.entities.filter((e) => e.kind === "player").length === 1,
    !!lessonFlags.jump,
    !!lessonFlags.coin,
    !!lessonFlags.played,
    !!lessonFlags.saved,
    !!lessonFlags.exported,
  ];
  useEffect(() => {
    if (lesson < 7 && completed[lesson]) {
      setLesson((l) => l + 1);
      localStorage.setItem("gc.lesson", String(lesson + 1));
    }
  }, [lessonFlags, lesson]);
  function resizePanel(
    which: "leftSize" | "rightSize" | "bottomSize",
    event: React.PointerEvent,
  ) {
    event.preventDefault();
    const start = which === "bottomSize" ? event.clientY : event.clientX,
      initial = settings[which];
    const move = (e: PointerEvent) => {
      const delta = (which === "bottomSize" ? e.clientY : e.clientX) - start;
      setSettings((s) => ({
        ...s,
        [which]: Math.max(
          which === "bottomSize" ? 180 : 180,
          Math.min(
            which === "bottomSize" ? 480 : 380,
            initial + delta * (which === "leftSize" ? 1 : -1),
          ),
        ),
      }));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }
  function changeRules(rules: Rule[], blockly = "") {
    if (!project) return;
    commit({ ...project, rules, blockly });
  }
  function makeProject() {
    const [w, h] = resolution.split("x").map(Number);
    const p = createProject(name.trim() || "Моя игра", template, style, w, h);
    try {
      saveProject(p);
      refresh();
      open(p);
      setWizard(false);
      setWizardStep(0);
    } catch (e) {
      fail(e);
    }
  }
  function wizardOpen() {
    setWizardStep(0);
    setWizard(true);
  }
  function toggleFavorite(kind: string) {
    setFavorites((items) =>
      items.includes(kind) ? items.filter((i) => i !== kind) : [...items, kind],
    );
  }
  const assetList = (Object.keys(kindIcons) as Entity["kind"][]).filter(
    (k) =>
      t(k)
        .toLocaleLowerCase("ru")
        .includes(assetSearch.toLocaleLowerCase("ru")) &&
      (!onlyFavorites || favorites.includes(k)),
  );
  const renderAssets = () => (
    <>
      <div className="resource-tools">
        <div className="search">
          <Search size={15} />
          <input
            value={assetSearch}
            placeholder={t("search")}
            onChange={(e) => setAssetSearch(e.target.value)}
          />
        </div>
        <button
          className={onlyFavorites ? "selected" : ""}
          onClick={() => setOnlyFavorites(!onlyFavorites)}
        >
          <Star size={14} />
          {t("favorites")}
        </button>
        <span className="muted small">{t("assetHelp")}</span>
      </div>
      <div className="asset-grid">
        {assetList.map((kind) => {
          const Icon = kindIcons[kind];
          return (
            <div className="asset" key={kind}>
              <button
                className="favorite"
                aria-label={t("favorites") + ": " + t(kind)}
                onClick={() => toggleFavorite(kind)}
              >
                <Star
                  size={12}
                  fill={favorites.includes(kind) ? "currentColor" : "none"}
                />
              </button>
              <button
                className="asset-main"
                disabled={playing}
                onClick={() =>
                  project
                    ? add(kind)
                    : notify(
                        "Создайте или откройте проект, чтобы добавить объект.",
                      )
                }
              >
                <span className={"asset-preview " + kind}>
                  <Icon
                    size={kind === "platform" ? 36 : 27}
                    strokeWidth={1.7}
                  />
                </span>
                <span>{t(kind)}</span>
                <small>
                  {project ? "Добавить в мир" : "Встроенный объект"}
                </small>
              </button>
            </div>
          );
        })}
        {!assetList.length && <p className="muted">{t("noResults")}</p>}
      </div>
    </>
  );
  const renderAcademy = () => (
    <div className="academy-content">
      <div className="academy-summary">
        <GraduationCap size={28} />
        <div>
          <b>{lesson >= 7 ? "Ваша первая игра готова!" : t(lessons[lesson])}</b>
          <p>
            {lesson >= 7
              ? "Повторите уроки или продолжите создавать свой мир."
              : instructions[lesson]}
          </p>
        </div>
        <span className="pill">{Math.min(lesson, 7)} / 7</span>
      </div>
      <div className="lesson-progress">
        {lessons.map((l, i) => (
          <button
            key={l}
            className={i === lesson ? "current" : i < lesson ? "complete" : ""}
            onClick={() => {
              setLesson(i);
              setLessonFlags({});
              localStorage.setItem("gc.lesson", String(i));
            }}
          >
            <span>{i < lesson ? <Check size={13} /> : i + 1}</span>
            {t(l)}
          </button>
        ))}
      </div>
      {lesson >= 7 && (
        <button
          onClick={() => {
            setLesson(0);
            setLessonFlags({});
            localStorage.setItem("gc.lesson", "0");
          }}
        >
          {t("finishLesson")}
        </button>
      )}
    </div>
  );
  const docs = (
    <div className="documentation">
      <h3>Первая игра за несколько минут</h3>
      <p>
        Создайте проект «Лесное приключение». В нём уже есть персонаж,
        платформы, пять монет и портал. Кликните объект, чтобы изменить его
        свойства; перетащите его мышью, чтобы изменить положение. Координаты
        указывают центр объекта.
      </p>
      <h3>Управление и механики</h3>
      <p>
        {t("controls")}. В свойствах персонажа настройте скорость, прыжок и
        двойной прыжок. В свойствах платформы включите движение. Монеты
        запускают событие «собрана монета», портал — «достигнут финиш». Если
        есть следующий уровень, портал откроет его.
      </p>
      <h3>Визуальная логика</h3>
      <p>
        В режиме «Создатель» откройте «Логика». Перетаскивайте события и
        вкладывайте действия: очки, звук и сообщение. В режиме «Профессионал»
        эти же правила доступны как JSON в Monaco. Все режимы сохраняют одни и
        те же данные.
      </p>
      <h3>Сохранение и восстановление</h3>
      <p>
        Проекты хранятся в профиле приложения. Автосохранение работает каждые 20
        секунд. При сохранении предыдущая версия попадает в резервные копии (12
        последних версий для всех проектов). Для переноса на другой компьютер
        скачайте проект JSON. Не очищайте данные браузера, пока не сделали
        копию.
      </p>
      <h3>Экспорт</h3>
      <p>
        «Экспорт HTML5» создаёт один автономный HTML-файл с игрой и ядром, без
        редактора и сетевых зависимостей. Откройте его в браузере с поддержкой
        WebGL. Игровой Windows EXE, импорт произвольных изображений, редакторы
        анимаций, API JavaScript/TypeScript и другие жанры ещё не реализованы.
      </p>
      <h3>Горячие клавиши</h3>
      <p>
        Ctrl+S — сохранить · Ctrl+Z — отменить · Ctrl+Shift+Z / Ctrl+Y —
        повторить · Ctrl+D — дублировать · Delete — удалить · F5 — запустить.
      </p>
      <h3>Ресурсы и производительность</h3>
      <p>
        Графика рисуется процедурно силами GameCreator. Режим «Экономное»
        отключает частицы и сглаживание. Целевые 4 ГБ RAM и встроенная графика
        пока не подтверждены измерениями на Windows.
      </p>
    </div>
  );
  const settingsDialog = settingsOpen && (
    <Modal title={t("settings")} onClose={() => setSettingsOpen(false)}>
      <div className="settings-form">
        <label>
          {t("theme")}
          <select
            value={settings.theme}
            onChange={(e) =>
              setSettings((s) => ({
                ...s,
                theme: e.target.value as Settings["theme"],
              }))
            }
          >
            <option value="dark">{t("dark")}</option>
            <option value="light">{t("light")}</option>
          </select>
        </label>
        <label>
          {t("accent")}
          <input
            type="color"
            value={settings.accent}
            onChange={(e) =>
              setSettings((s) => ({ ...s, accent: e.target.value }))
            }
          />
        </label>
        <label>
          {t("graphics")}
          <select
            value={settings.low ? "low" : "high"}
            onChange={(e) =>
              setSettings((s) => ({ ...s, low: e.target.value === "low" }))
            }
          >
            <option value="high">{t("high")}</option>
            <option value="low">{t("low")}</option>
          </select>
        </label>
        {(["muted", "left", "right", "bottom", "swapped"] as const).map(
          (key, i) => (
            <label key={key}>
              {
                [
                  t("mute"),
                  t("showObjects"),
                  t("showProperties"),
                  t("showBottom"),
                  "Поменять боковые панели местами",
                ][i]
              }
              <input
                type="checkbox"
                checked={settings[key]}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, [key]: e.target.checked }))
                }
              />
            </label>
          ),
        )}
        <button onClick={() => setSettings(defaults)}>
          {t("resetLayout")}
        </button>
      </div>
    </Modal>
  );
  const wizardDialog = wizard && (
    <Modal title={t("newProject")} onClose={() => setWizard(false)} wide>
      <div className="wizard-steps">
        {["Идея", "Основа", "Создание"].map((s, i) => (
          <span key={s} className={i === wizardStep ? "active" : ""}>
            <b>{i + 1}</b>
            {s}
          </span>
        ))}
      </div>
      {wizardStep === 0 ? (
        <div className="wizard-form">
          <label>
            {t("name")}
            <input
              autoFocus
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Жанр
            <select>
              <option>Платформер</option>
            </select>
          </label>
          <p className="muted small">{t("onlyPlatformer")}</p>
          <label>
            {t("style")}
            <div className="style-options">
              {(["forest", "night", "sunset"] as const).map((s) => (
                <button
                  key={s}
                  className={style === s ? "chosen" : ""}
                  onClick={() => setStyle(s)}
                >
                  <Landscape variant={s} />
                  <span>{t(s)}</span>
                </button>
              ))}
            </div>
          </label>
        </div>
      ) : wizardStep === 1 ? (
        <div className="wizard-form">
          <label>
            {t("template")}
            <div className="template-options">
              <button
                className={template === "platformer" ? "chosen" : ""}
                onClick={() => setTemplate("platformer")}
              >
                <Landscape variant={style} />
                <b>{t("platformer")}</b>
                <span>Работающий уровень с монетами и финишем</span>
              </button>
              <button
                className={template === "empty" ? "chosen" : ""}
                onClick={() => setTemplate("empty")}
              >
                <div className="empty-preview">
                  <Plus size={36} />
                </div>
                <b>{t("empty")}</b>
                <span>Чистая сцена для вашей идеи</span>
              </button>
            </div>
          </label>
          <label>
            {t("resolution")}
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
            >
              <option value="960x540">960 × 540 · 16:9</option>
              <option value="1280x720">1280 × 720 · HD</option>
              <option value="640x480">640 × 480 · 4:3</option>
            </select>
          </label>
        </div>
      ) : (
        <div className="wizard-confirm">
          <Landscape variant={style} />
          <h2>{name || "Моя игра"}</h2>
          <p>
            {template === "platformer" ? t("platformer") : t("empty")} ·{" "}
            {resolution.replace("x", " × ")}
          </p>
          <p className="muted">Всё готово. Ваш мир ждёт первых изменений.</p>
        </div>
      )}
      <div className="modal-actions">
        <button
          onClick={() =>
            wizardStep > 0 ? setWizardStep((s) => s - 1) : setWizard(false)
          }
        >
          {wizardStep > 0 ? "Назад" : t("cancel")}
        </button>
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() =>
            wizardStep < 2 ? setWizardStep((s) => s + 1) : makeProject()
          }
        >
          {wizardStep === 2 ? t("start") : t("continue")}
          <ChevronRight size={16} />
        </button>
      </div>
    </Modal>
  );
  const leftPanel = (
    <aside className="object-panel panel">
      <div className="panel-heading">
        <span>
          <Layers size={15} />
          {t("objects")}
        </span>
        <span className="count">{scene?.entities.length}</span>
      </div>
      <div className="scene-selector">
        <select
          aria-label={t("scenes")}
          disabled={playing}
          value={sceneId}
          onChange={(e) => {
            setSceneId(e.target.value);
            setSelected(undefined);
          }}
        >
          {project?.scenes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.id === project.startScene ? " ●" : ""}
            </option>
          ))}
        </select>
        <IconButton
          label={t("addScene")}
          disabled={playing}
          onClick={() => {
            if (!project) return;
            const next = createProject(
              "Уровень",
              "platformer",
              project.style,
              project.width,
              project.height,
            ).scenes[0];
            next.name = `Уровень ${project.scenes.length + 1}`;
            commit({ ...project, scenes: [...project.scenes, next] });
            setSceneId(next.id);
            setSelected(undefined);
          }}
        >
          <Plus size={15} />
        </IconButton>
      </div>
      <div className="object-list">
        {scene?.entities.map((e) => {
          const Icon = kindIcons[e.kind];
          return (
            <button
              key={e.id}
              className={selected === e.id ? "selected" : ""}
              onClick={() => select(e.id)}
            >
              <Icon size={15} style={{ color: e.color }} />
              <span>{e.name}</span>
              {e.kind === "player" && <span className="tiny-dot" />}
            </button>
          );
        })}
      </div>
      <div className="object-actions">
        <button disabled={playing} onClick={() => add("platform")}>
          <Plus size={14} />
          {t("add")}
        </button>
        <IconButton
          label={t("duplicate")}
          disabled={!object || playing}
          onClick={duplicate}
        >
          <Copy size={14} />
        </IconButton>
        <IconButton
          label={t("remove")}
          disabled={!object || playing}
          onClick={removeObject}
        >
          <Trash2 size={14} />
        </IconButton>
      </div>
      <div className="scene-properties">
        <label>
          {t("name")}
          <input
            disabled={playing}
            value={scene?.name || ""}
            maxLength={100}
            onChange={(e) => {
              if (project && scene && e.target.value)
                commit({
                  ...project,
                  scenes: project.scenes.map((s) =>
                    s.id === scene.id ? { ...s, name: e.target.value } : s,
                  ),
                });
            }}
          />
        </label>
        <label>
          {t("background")}
          <input
            type="color"
            disabled={playing}
            value={scene?.background || "#132d32"}
            onChange={(e) => {
              if (project && scene)
                commit({
                  ...project,
                  scenes: project.scenes.map((s) =>
                    s.id === scene.id
                      ? { ...s, background: e.target.value }
                      : s,
                  ),
                });
            }}
          />
        </label>
        {scene?.id !== project?.startScene && (
          <button
            disabled={playing}
            onClick={() =>
              project && scene && commit({ ...project, startScene: scene.id })
            }
          >
            {t("setStart")}
          </button>
        )}
        {project && project.scenes.length > 1 && (
          <button
            className="danger-text"
            disabled={playing}
            onClick={() => {
              const remaining = project.scenes.filter((s) => s.id !== sceneId);
              commit({
                ...project,
                scenes: remaining,
                startScene: remaining.some((s) => s.id === project.startScene)
                  ? project.startScene
                  : remaining[0].id,
              });
              setSceneId(remaining[0].id);
              setSelected(undefined);
            }}
          >
            {t("deleteScene")}
          </button>
        )}
      </div>
    </aside>
  );
  const rightPanel = (
    <aside className="properties-panel panel">
      <div className="panel-heading">
        <span>
          <SlidersHorizontal size={15} />
          {t("properties")}
        </span>
        <Settings2 size={14} />
      </div>
      {object ? (
        <fieldset disabled={playing} className="property-form">
          <div className="object-title">
            <span
              style={{ background: object.color + "22", color: object.color }}
            >
              {(() => {
                const Icon = kindIcons[object.kind];
                return <Icon size={20} />;
              })()}
            </span>
            <div>
              <b>{t(object.kind)}</b>
              <small>{object.id.slice(0, 8)}</small>
            </div>
          </div>
          <label>
            {t("name")}
            <input
              value={object.name}
              maxLength={100}
              onChange={(e) =>
                e.target.value && updateObject({ name: e.target.value })
              }
            />
          </label>
          <h4>{t("position")}</h4>
          <div className="numeric-pair">
            {(["x", "y"] as const).map((key) => (
              <label key={key}>
                <span>{key.toUpperCase()}</span>
                <input
                  aria-label={key.toUpperCase()}
                  type="number"
                  value={Math.round(object[key])}
                  min={-100000}
                  max={100000}
                  onChange={(e) =>
                    Number.isFinite(e.target.valueAsNumber) &&
                    updateObject({ [key]: e.target.valueAsNumber })
                  }
                />
              </label>
            ))}
          </div>
          <h4>{t("size")}</h4>
          <div className="numeric-pair">
            {(["width", "height"] as const).map((key) => (
              <label key={key}>
                <span>{key === "width" ? "Ш" : "В"}</span>
                <input
                  aria-label={key === "width" ? "Ширина" : "Высота"}
                  type="number"
                  value={object[key]}
                  min={4}
                  max={5000}
                  onChange={(e) =>
                    Number.isFinite(e.target.valueAsNumber) &&
                    updateObject({ [key]: e.target.valueAsNumber })
                  }
                />
              </label>
            ))}
          </div>
          <label className="inline-label">
            {t("color")}
            <input
              type="color"
              value={object.color}
              onChange={(e) => updateObject({ color: e.target.value })}
            />
          </label>
          <label className="inline-label">
            {t("visible")}
            <input
              type="checkbox"
              checked={object.visible}
              onChange={(e) => updateObject({ visible: e.target.checked })}
            />
          </label>
          <h4>
            <Sparkles size={13} />
            {t("behaviors")}
          </h4>
          {object.kind === "player" ? (
            <>
              <div className="behavior-tag">
                <Gamepad2 size={14} />
                Управление и гравитация
                <Check size={13} />
              </div>
              <label>
                {t("speed")}
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={0.5}
                  value={object.speed}
                  onChange={(e) => updateObject({ speed: +e.target.value })}
                />
                <output>{object.speed}</output>
              </label>
              <label>
                {t("jump")}
                <input
                  aria-label={t("jump")}
                  type="range"
                  min={0}
                  max={30}
                  step={0.5}
                  value={object.jump}
                  onChange={(e) => updateObject({ jump: +e.target.value })}
                />
                <output>{object.jump}</output>
              </label>
              <label className="inline-label">
                {t("doubleJump")}
                <input
                  type="checkbox"
                  checked={object.doubleJump}
                  onChange={(e) =>
                    updateObject({ doubleJump: e.target.checked })
                  }
                />
              </label>
            </>
          ) : object.kind === "platform" ? (
            <>
              <label className="inline-label">
                {t("moving")}
                <input
                  type="checkbox"
                  checked={object.moving}
                  onChange={(e) => updateObject({ moving: e.target.checked })}
                />
              </label>
              {object.moving && (
                <label>
                  {t("range")}
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={object.range}
                    onChange={(e) => updateObject({ range: +e.target.value })}
                  />
                </label>
              )}
            </>
          ) : (
            <p className="property-hint">
              {
                (
                  {
                    coin: "При касании запускает событие сбора и исчезает.",
                    goal: "Переводит на следующий уровень или завершает игру.",
                    hazard: "Возвращает персонажа в точку появления.",
                    decoration: "Украшает мир. Не участвует в столкновениях.",
                  } as Record<string, string>
                )[object.kind]
              }
            </p>
          )}
          <button
            className="wide-button"
            onClick={() => {
              setTab("logic");
              setSettings((s) => ({ ...s, bottom: true }));
              setMode("creator");
            }}
          >
            <Workflow size={14} />
            {t("logic")}
            <ArrowUpRight size={14} />
          </button>
        </fieldset>
      ) : (
        <div className="empty-properties">
          <MousePointer2 size={30} />
          <p>{t("select")}</p>
          <small>Каждый объект — часть вашей истории.</small>
        </div>
      )}
    </aside>
  );
  return (
    <div className={"app " + (project ? "studio-app" : "hub-app")}>
      <input
        ref={file}
        className="hidden"
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            if (f.size > 8_000_000) throw new Error("Проект превышает 8 МБ");
            const p = parseProject(await f.text());
            saveProject(p);
            refresh();
            open(p);
          } catch (e) {
            fail(e);
          }
          e.target.value = "";
        }}
      />
      {project ? (
        <>
          <header className="studio-header">
            <button
              className="brand compact"
              onClick={goBack}
              title={t("back")}
            >
              <span className="brand-mark">
                <Hexagon size={22} />
              </span>
              <b>GameCreator</b>
            </button>
            <span className="header-divider" />
            <button className="breadcrumb" onClick={goBack}>
              {t("projects")}
              <ChevronRight size={13} />
            </button>
            <strong className="project-name">
              {project.name}
              <span
                className={dirty ? "unsaved-dot" : "saved-dot"}
                title={dirty ? t("unsaved") : t("saved")}
              />
            </strong>
            <div className="header-spacer" />
            <select
              className="mode-select"
              aria-label={t("mode")}
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              {(["beginner", "creator", "pro"] as const).map((m) => (
                <option key={m} value={m}>
                  {t(m)}
                </option>
              ))}
            </select>
            <IconButton
              label={t("settings")}
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 size={17} />
            </IconButton>
            <button
              className="export-button"
              data-tutorial="export"
              onClick={exportGame}
            >
              <Download size={15} />
              {t("export")}
            </button>
          </header>
          <div className="studio-toolbar">
            <div className="toolbar-group">
              <IconButton label={t("save") + " · Ctrl+S"} onClick={save}>
                <Save size={17} />
              </IconButton>
              <IconButton
                label={t("saveFile")}
                onClick={() => {
                  void saveFile(JSON.stringify(project, null, 2), "json").catch(
                    fail,
                  );
                }}
              >
                <FolderOpen size={17} />
              </IconButton>
              <span className="toolbar-separator" />
              <IconButton
                label={t("undo")}
                disabled={!undo.current.length || playing}
                onClick={() => travel(false)}
              >
                <Undo2 size={17} />
              </IconButton>
              <IconButton
                label={t("redo")}
                disabled={!redo.current.length || playing}
                onClick={() => travel(true)}
              >
                <Redo2 size={17} />
              </IconButton>
            </div>
            <div className="run-controls">
              <button
                className={"run-button " + (playing ? "running" : "")}
                disabled={playing}
                data-tutorial="run"
                onClick={run}
              >
                <Play size={14} fill="currentColor" />
                {t("run")}
              </button>
              <IconButton
                label={paused ? t("resume") : t("pause")}
                disabled={!playing}
                active={paused}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </IconButton>
              <IconButton
                label={t("stop")}
                disabled={!playing}
                onClick={() => {
                  setPlaying(false);
                  setPaused(false);
                  setGameMessage("");
                }}
              >
                <Square size={14} />
              </IconButton>
            </div>
            <div className="toolbar-group">
              <IconButton
                label={t("showObjects")}
                active={settings.left}
                onClick={() => setSettings((s) => ({ ...s, left: !s.left }))}
              >
                <PanelLeft size={17} />
              </IconButton>
              <IconButton
                label={t("showProperties")}
                active={settings.right}
                onClick={() => setSettings((s) => ({ ...s, right: !s.right }))}
              >
                <PanelRight size={17} />
              </IconButton>
              <IconButton
                label={t("academy")}
                active={tab === "academy"}
                onClick={() => {
                  setTab("academy");
                  setSettings((s) => ({ ...s, bottom: true }));
                }}
              >
                <GraduationCap size={18} />
              </IconButton>
            </div>
          </div>
          <div
            className="studio-workspace"
            style={{
              gridTemplateColumns: `${settings.left ? settings.leftSize + "px 5px " : ""}minmax(240px,1fr)${settings.right ? " 5px " + settings.rightSize + "px" : ""}`,
              gridTemplateRows: `minmax(220px,1fr)${settings.bottom ? " 5px " + settings.bottomSize + "px" : ""}`,
            }}
          >
            {settings.left && (
              <>
                <div className="left-area">
                  {settings.swapped ? rightPanel : leftPanel}
                </div>
                <div
                  className="splitter vertical left-split"
                  role="separator"
                  aria-label="Размер левой панели"
                  onPointerDown={(e) => resizePanel("leftSize", e)}
                />
              </>
            )}
            <main
              className="world-panel panel"
              style={{ gridColumn: settings.left ? 3 : 1 }}
            >
              <div className="world-heading">
                <span>
                  <span className="tiny-dot" />
                  {t("world")}
                  <span className="slash">/</span>
                  <span className="muted">{scene?.name}</span>
                </span>
                <div>
                  <IconButton
                    label={t("grid")}
                    active={grid}
                    disabled={playing}
                    onClick={() => setGrid(!grid)}
                  >
                    <Grid2X2 size={14} />
                  </IconButton>
                  <span className="resolution-label">
                    {project.width} × {project.height}
                  </span>
                </div>
              </div>
              <div
                className={"world-viewport " + (playing ? "is-playing" : "")}
              >
                <div
                  className="world-canvas-frame"
                  style={{ aspectRatio: project.width + "/" + project.height }}
                >
                  <World
                    project={project}
                    sceneId={sceneId}
                    selected={selected}
                    playing={playing}
                    paused={paused}
                    grid={grid}
                    low={settings.low}
                    muted={settings.muted}
                    onSelect={select}
                    onMove={(id, x, y) => {
                      if (!scene) return;
                      commit({
                        ...project,
                        scenes: project.scenes.map((s) =>
                          s.id === scene.id
                            ? {
                                ...s,
                                entities: s.entities.map((e) =>
                                  e.id === id
                                    ? {
                                        ...e,
                                        x: grid
                                          ? Math.round(x / 20) * 20
                                          : Math.round(x),
                                        y: grid
                                          ? Math.round(y / 20) * 20
                                          : Math.round(y),
                                      }
                                    : e,
                                ),
                              }
                            : s,
                        ),
                      });
                    }}
                    onStats={(fps, score) => setStats({ fps, score })}
                    onMessage={setGameMessage}
                    onError={setError}
                  />
                  {playing && (
                    <>
                      <div className="game-hud">
                        <Coins size={15} />
                        {stats.score}
                      </div>
                      {gameMessage && (
                        <div className="game-message">{gameMessage}</div>
                      )}
                      {paused && (
                        <div className="paused-overlay">{t("pause")}</div>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="viewport-footer">
                <span>
                  <MousePointer2 size={12} />
                  {playing ? t("controls") : "Выделить · Перетащить · Изменить"}
                </span>
                <span>
                  {playing
                    ? `${stats.fps} ${t("fps")}`
                    : t("grid") + ": " + (grid ? "20 px" : "выкл.")}
                </span>
              </div>
            </main>
            {settings.right && (
              <>
                <div
                  className="splitter vertical right-split"
                  style={{ gridColumn: settings.left ? 4 : 2 }}
                  role="separator"
                  aria-label="Размер правой панели"
                  onPointerDown={(e) => resizePanel("rightSize", e)}
                />
                <div
                  className="right-area"
                  style={{ gridColumn: settings.left ? 5 : 3 }}
                >
                  {settings.swapped ? leftPanel : rightPanel}
                </div>
              </>
            )}
            {settings.bottom && (
              <>
                <div
                  className="splitter horizontal"
                  role="separator"
                  aria-label="Высота нижней панели"
                  onPointerDown={(e) => resizePanel("bottomSize", e)}
                />
                <section className="bottom-panel panel">
                  <div className="bottom-tabs">
                    {(
                      [
                        ["assets", Boxes],
                        ["logic", Workflow],
                        ["console", Terminal],
                        ["academy", GraduationCap],
                        ["help", HelpCircle],
                      ] as const
                    ).map(([key, Icon]) => (
                      <button
                        key={key}
                        className={tab === key ? "selected" : ""}
                        onClick={() => setTab(key)}
                      >
                        <Icon size={14} />
                        {t(key)}
                        {key === "console" && diagnostics.length > 0 && (
                          <span className="count">{diagnostics.length}</span>
                        )}
                      </button>
                    ))}
                    <div className="header-spacer" />
                    <IconButton
                      label="Скрыть нижнюю панель"
                      onClick={() =>
                        setSettings((s) => ({ ...s, bottom: false }))
                      }
                    >
                      <ChevronDown size={16} />
                    </IconButton>
                  </div>
                  <div
                    className={
                      "bottom-content " +
                      (tab === "logic" ? "logic-content" : "")
                    }
                  >
                    {tab === "assets" ? (
                      renderAssets()
                    ) : tab === "logic" ? (
                      <>
                        {mode === "beginner" ? (
                          <div className="logic-intro">
                            <Workflow size={30} />
                            <h3>Логика вашей игры</h3>
                            <p>
                              Собирайте правила из понятных событий и действий.
                            </p>
                            <button
                              className="primary"
                              onClick={() => setMode("creator")}
                            >
                              Перейти в режим «Создатель»
                              <ArrowUpRight size={15} />
                            </button>
                          </div>
                        ) : (
                          <Suspense
                            fallback={
                              <p className="muted loading">
                                Загружаем редактор…
                              </p>
                            }
                          >
                            {playing ? (
                              <p className="panel-note">
                                Остановите игру, чтобы изменить правила.
                              </p>
                            ) : mode === "pro" ? (
                              <CodeEditor
                                key={project.id + flowRevision}
                                rules={project.rules}
                                onChange={(rules) => changeRules(rules)}
                                onError={setError}
                              />
                            ) : (
                              <div className="flow-wrap">
                                <p className="panel-note">{t("flowHelp")}</p>
                                <FlowEditor
                                  key={project.id + flowRevision}
                                  rules={project.rules}
                                  state={project.blockly}
                                  onChange={changeRules}
                                  onError={setError}
                                />
                              </div>
                            )}
                          </Suspense>
                        )}
                      </>
                    ) : tab === "console" ? (
                      <div className="diagnostics">
                        <div className="diagnostic-summary">
                          <ShieldCheck size={24} />
                          <div>
                            <b>
                              {diagnostics.length
                                ? `Найдено замечаний: ${diagnostics.length}`
                                : t("noIssues")}
                            </b>
                            <p>
                              Проверены персонажи, платформы, финиши и границы
                              сцен.
                            </p>
                          </div>
                        </div>
                        {diagnostics.map((d, i) => (
                          <button
                            key={i}
                            className={"diagnostic " + d.level}
                            onClick={() => d.entityId && select(d.entityId)}
                          >
                            <AlertTriangle size={15} />
                            {d.message}
                          </button>
                        ))}
                      </div>
                    ) : tab === "academy" ? (
                      renderAcademy()
                    ) : (
                      <div className="assistant">
                        <div className="assistant-icon">
                          <BookOpen size={25} />
                        </div>
                        <div>
                          <h3>Разберёмся вместе</h3>
                          <p>
                            Офлайн-справочник и диагностика. Внешняя ИИ-модель
                            не подключена.
                          </p>
                          <div className="assistant-actions">
                            <button
                              onClick={() => {
                                setTab("console");
                              }}
                            >
                              Почему игра не запускается?
                            </button>
                            <button
                              onClick={() => {
                                const player = scene?.entities.find(
                                  (e) => e.kind === "player",
                                );
                                if (player) {
                                  select(player.id);
                                  notify(
                                    "Измените «Скорость» и «Сила прыжка» в свойствах персонажа.",
                                  );
                                } else
                                  notify(
                                    "Добавьте персонажа из библиотеки ресурсов.",
                                  );
                              }}
                            >
                              Как настроить персонажа?
                            </button>
                            <button
                              onClick={() => {
                                setTab("logic");
                                setMode("creator");
                              }}
                            >
                              Как добавить очки за монету?
                            </button>
                            <button
                              onClick={() => {
                                setSettings((s) => ({ ...s, low: true }));
                                notify(
                                  "Экономное качество включено: частицы и сглаживание отключены.",
                                );
                              }}
                            >
                              Как повысить производительность?
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
          <footer className="studio-status">
            <span>
              <span className={dirty ? "unsaved-dot" : "saved-dot"} />
              {dirty ? t("unsaved") : t("saved")}
            </span>
            <span>{t("autosave")}</span>
            <div className="header-spacer" />
            {!settings.bottom && (
              <button
                onClick={() => setSettings((s) => ({ ...s, bottom: true }))}
              >
                {t("layout")}
                <ChevronDown size={12} />
              </button>
            )}
            <span>
              <ShieldCheck size={12} />
              {t("offline")}
            </span>
            <span>GameCreator {ENGINE_VERSION}</span>
          </footer>
        </>
      ) : (
        <>
          <aside className="hub-sidebar">
            <button className="brand" onClick={() => setPage("projects")}>
              <span className="brand-mark">
                <Hexagon size={26} />
              </span>
              <span>
                <b>GameCreator</b>
                <small>СОЗДАВАЙТЕ СВОИ МИРЫ</small>
              </span>
            </button>
            <div className="workspace-label">ВАШЕ ПРОСТРАНСТВО</div>
            <nav>
              {(
                [
                  ["projects", Grid2X2],
                  ["templates", Layers],
                  ["academy", GraduationCap],
                  ["assets", Boxes],
                ] as const
              ).map(([key, Icon]) => (
                <button
                  key={key}
                  className={page === key ? "selected" : ""}
                  onClick={() => {
                    setPage(key);
                    setSearch("");
                  }}
                >
                  <Icon size={18} />
                  {t(key)}
                  {key === "projects" && (
                    <span className="count">{projects.length}</span>
                  )}
                  {key === "academy" && (
                    <span className="nav-badge">НАЧНИТЕ ЗДЕСЬ</span>
                  )}
                </button>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <div className="offline-card">
                <span className="online-light" />
                <div>
                  <b>Ваши идеи всегда с вами</b>
                  <p>{t("offline")}</p>
                </div>
              </div>
              <nav>
                <button
                  className={page === "backups" ? "selected" : ""}
                  onClick={() => {
                    refresh();
                    setPage("backups");
                  }}
                >
                  <History size={17} />
                  {t("backups")}
                </button>
                <button
                  className={page === "docs" ? "selected" : ""}
                  onClick={() => setPage("docs")}
                >
                  <BookOpen size={17} />
                  {t("docs")}
                </button>
                <button onClick={() => setSettingsOpen(true)}>
                  <Settings2 size={17} />
                  {t("settings")}
                </button>
              </nav>
              <div className="sidebar-version">
                <span className="mini-logo">
                  <Hexagon size={16} />
                </span>
                <span>
                  GameCreator <b>{ENGINE_VERSION}</b>
                  <small>Ранняя версия · 2D Studio</small>
                </span>
                <span className="version-dot" />
              </div>
            </div>
          </aside>
          <main className="hub-main">
            <header className="hub-header">
              <div className="breadcrumbs">
                Рабочее пространство
                <ChevronRight size={14} />
                <b>{t(page)}</b>
              </div>
              <div className="hub-header-right">
                <span className="local-badge">
                  <ShieldCheck size={13} />
                  Локально на устройстве
                </span>
                <IconButton
                  label={t("settings")}
                  onClick={() => setSettingsOpen(true)}
                >
                  <Settings2 size={18} />
                </IconButton>
                <div className="avatar">ВЫ</div>
              </div>
            </header>
            <div className="hub-content">
              {page === "projects" ? (
                <>
                  <section className="welcome-row">
                    <div>
                      <div className="eyebrow">{t("welcomeBadge")}</div>
                      <h1>{t("welcome")}</h1>
                      <p>{t("intro")}</p>
                    </div>
                    <div className="welcome-actions">
                      <button onClick={importProject}>
                        <FolderOpen size={16} />
                        {t("open")}
                      </button>
                      <button className="primary" onClick={wizardOpen}>
                        <Plus size={17} />
                        {t("create")}
                      </button>
                    </div>
                  </section>
                  <section className="featured-grid">
                    <div className="feature-card">
                      <Landscape />
                      <div className="feature-shade" />
                      <div className="feature-content">
                        <span className="feature-label">
                          <span className="tiny-dot" />
                          {t("featured")}
                        </span>
                        <h2>{t("platformer")}</h2>
                        <p>{t("featuredText")}</p>
                        <button
                          onClick={() => {
                            setTemplate("platformer");
                            wizardOpen();
                          }}
                        >
                          Создать по шаблону
                          <ArrowUpRight size={16} />
                        </button>
                      </div>
                      <div className="art-label">
                        <Gamepad2 size={12} />
                        2D · Платформер
                      </div>
                    </div>
                    <div className="learn-card">
                      <div className="learn-icon">
                        <GraduationCap size={29} />
                        <span className="little-star">✦</span>
                      </div>
                      <span className="eyebrow">GAMECREATOR ACADEMY</span>
                      <h2>{t("learn")}</h2>
                      <p>{t("learnText")}</p>
                      <div className="progress-track">
                        <span style={{ width: `${(lesson / 7) * 100}%` }} />
                      </div>
                      <small>{lesson} из 7 шагов завершено</small>
                      <button
                        onClick={() => {
                          const p = createProject("Моя первая игра");
                          try {
                            saveProject(p);
                            open(p);
                            setTab("academy");
                            setSettings((s) => ({ ...s, bottom: true }));
                          } catch (e) {
                            fail(e);
                          }
                        }}
                      >
                        {lesson > 0 ? t("continue") : t("getStarted")}
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </section>
                  <section className="recent-section">
                    <div className="section-title">
                      <h2>
                        {t("recent")}
                        <span className="count">{projects.length}</span>
                      </h2>
                      <div className="search">
                        <Search size={15} />
                        <input
                          aria-label="Найти проект"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Найти проект…"
                        />
                        <Keyboard size={14} />
                      </div>
                    </div>
                    <div className="project-grid">
                      {projects
                        .filter((p) =>
                          p.name
                            .toLocaleLowerCase("ru")
                            .includes(search.toLocaleLowerCase("ru")),
                        )
                        .map((p) => (
                          <button
                            className="project-card"
                            key={p.id}
                            onClick={() => open(p)}
                          >
                            <div className="project-cover">
                              <Landscape variant={p.style} />
                              <span className="project-cover-tag">2D</span>
                              <span className="open-project-arrow">
                                <ArrowUpRight size={18} />
                              </span>
                            </div>
                            <div className="project-card-info">
                              <b>{p.name}</b>
                              <small>
                                <span>
                                  {new Intl.DateTimeFormat("ru", {
                                    day: "numeric",
                                    month: "short",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }).format(new Date(p.modified))}
                                </span>
                                <span>v{p.engineVersion}</span>
                              </small>
                            </div>
                          </button>
                        ))}
                      <button className="new-project-card" onClick={wizardOpen}>
                        <span>
                          <Plus size={24} />
                        </span>
                        <b>{t("newProject")}</b>
                        <small>Начните с вашей идеи</small>
                      </button>
                    </div>
                    {!projects.length && (
                      <p className="empty-hint">
                        Здесь будут ваши миры. Первый шаг — создать новую игру.
                      </p>
                    )}
                  </section>
                  <div className="hub-tip">
                    <span>
                      <Sparkles size={17} />
                      <b>Маленькая идея — большое приключение.</b> Начните с
                      одного уровня и добавляйте новое по пути.
                    </span>
                    <button onClick={() => setPage("docs")}>
                      Советы создателю
                      <ArrowUpRight size={14} />
                    </button>
                  </div>
                </>
              ) : page === "templates" ? (
                <>
                  <div className="page-intro">
                    <div className="eyebrow">БЫСТРЫЙ СТАРТ</div>
                    <h1>{t("templates")}</h1>
                    <p>
                      Каждый готовый шаблон можно сразу запустить и изменить под
                      себя.
                    </p>
                  </div>
                  <div className="large-template">
                    <Landscape />
                    <div>
                      <span className="pill">Рабочий шаблон</span>
                      <h2>{t("platformer")}</h2>
                      <p>{t("featuredText")}</p>
                      <p className="muted">
                        Управление · Гравитация · Прыжки · Монеты · Финиш
                      </p>
                      <button
                        className="primary"
                        onClick={() => {
                          setTemplate("platformer");
                          wizardOpen();
                        }}
                      >
                        {t("create")}
                        <ArrowUpRight size={16} />
                      </button>
                    </div>
                  </div>
                  <p className="muted">
                    RPG, гонки, кликер и другие жанры включены в план
                    разработки.
                  </p>
                </>
              ) : page === "academy" ? (
                <>
                  <div className="page-intro">
                    <div className="eyebrow">УЧИТЕСЬ НА ПРАКТИКЕ</div>
                    <h1>GameCreator Academy</h1>
                    <p>
                      Семь шагов к первой игре. Проверка действий прямо в
                      студии.
                    </p>
                  </div>
                  {renderAcademy()}
                  <button
                    className="primary"
                    onClick={() => {
                      const p = createProject("Учебный проект");
                      try {
                        saveProject(p);
                        open(p);
                        setTab("academy");
                        setSettings((s) => ({ ...s, bottom: true }));
                      } catch (e) {
                        fail(e);
                      }
                    }}
                  >
                    {t("openStudio")}
                    <ArrowUpRight size={16} />
                  </button>
                </>
              ) : page === "assets" ? (
                <>
                  <div className="page-intro">
                    <div className="eyebrow">СОБЕРИТЕ СВОЙ МИР</div>
                    <h1>{t("assets")}</h1>
                    <p>
                      Шесть встроенных объектов с готовыми игровыми механиками.
                    </p>
                  </div>
                  {renderAssets()}
                </>
              ) : page === "backups" ? (
                <>
                  <div className="page-intro">
                    <div className="eyebrow">TIME MACHINE</div>
                    <h1>{t("backups")}</h1>
                    <p>
                      До 12 последних сохранений. Восстановление создаёт
                      отдельную копию проекта.
                    </p>
                  </div>
                  {backups.length ? (
                    backups.map((p, i) => (
                      <div className="backup-row" key={i}>
                        <History size={21} />
                        <div>
                          <b>{p.name}</b>
                          <small>
                            {new Date(p.modified).toLocaleString("ru")}
                          </small>
                        </div>
                        <button
                          onClick={() => {
                            const restored = {
                              ...p,
                              id: uid(),
                              name: p.name + " — восстановлено",
                            };
                            try {
                              saveProject(restored);
                              open(restored);
                              notify(t("restoreWarning"));
                            } catch (e) {
                              fail(e);
                            }
                          }}
                        >
                          {t("restore")}
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="empty-state">
                      <History size={40} />
                      <p>{t("emptyBackups")}</p>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="page-intro">
                    <div className="eyebrow">СОЗДАВАЙТЕ С УВЕРЕННОСТЬЮ</div>
                    <h1>{t("documentation")}</h1>
                    <p>
                      Всё, что нужно для работы с первой версией GameCreator.
                    </p>
                  </div>
                  {docs}
                </>
              )}
              <footer className="hub-footer">
                <span>
                  <Hexagon size={13} />
                  Сделано для ваших идей
                </span>
                <span>{t("tagline")}</span>
                <button onClick={() => setPage("docs")}>
                  Помощь и документация
                  <ArrowUpRight size={12} />
                </button>
              </footer>
            </div>
          </main>
        </>
      )}
      {settingsDialog}
      {wizardDialog}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}
      {error && (
        <div className="error-toast" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <IconButton label={t("close")} onClick={() => setError("")}>
            <X size={17} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
