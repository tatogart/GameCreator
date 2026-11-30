import { useEffect, useRef } from "react";
import { GameRuntime } from "../engine/runtime";
import type { Project } from "../engine/model";
export function World({
  project,
  sceneId,
  selected,
  playing,
  paused,
  grid,
  low,
  muted,
  onSelect,
  onMove,
  onStats,
  onMessage,
  onError,
}: {
  project: Project;
  sceneId: string;
  selected?: string;
  playing: boolean;
  paused: boolean;
  grid: boolean;
  low: boolean;
  muted: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onStats: (fps: number, score: number) => void;
  onMessage: (s: string) => void;
  onError: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    runtime = useRef<GameRuntime | null>(null);
  const callbacks = useRef({ onSelect, onMove, onStats, onMessage, onError });
  callbacks.current = { onSelect, onMove, onStats, onMessage, onError };
  useEffect(() => {
    const engine = new GameRuntime(
      host.current!,
      playing ? project : { ...project, startScene: sceneId },
      {
        editing: !playing,
        selected,
        grid,
        low,
        muted,
        onSelect: (id) => callbacks.current.onSelect(id),
        onMove: (id, x, y) => callbacks.current.onMove(id, x, y),
        onStats: (fps, score) => callbacks.current.onStats(fps, score),
        onMessage: (s) => callbacks.current.onMessage(s),
      },
    );
    runtime.current = engine;
    void engine
      .init()
      .catch(() =>
        callbacks.current.onError(
          "Не удалось запустить WebGL. Проверьте поддержку графики в браузере.",
        ),
      );
    return () => {
      engine.destroy();
      runtime.current = null;
    };
  }, [project, sceneId, playing, grid, low, muted]);
  useEffect(() => {
    runtime.current?.setPaused(paused);
  }, [paused]);
  useEffect(() => {
    runtime.current?.select(selected);
  }, [selected]);
  return <div className="canvas-host" ref={host} />;
}
