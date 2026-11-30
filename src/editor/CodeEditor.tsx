import { useEffect, useRef, useState } from "react";
import * as monaco from "monaco-editor/editor/editor.api.js";
import "monaco-editor/language/json/monaco.contribution.js";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import JsonWorker from "monaco-editor/language/json/json.worker?worker";
import { z } from "zod";
import { ruleSchema, type Rule } from "../engine/model";
import { t } from "../i18n/ru";
self.MonacoEnvironment = {
  getWorker: (_id, label) =>
    label === "json" ? new JsonWorker() : new EditorWorker(),
};
export default function CodeEditor({
  rules,
  onChange,
  onError,
}: {
  rules: Rule[];
  onChange: (rules: Rule[]) => void;
  onError: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    editor.current = monaco.editor.create(host.current!, {
      value: JSON.stringify(rules, null, 2),
      language: "json",
      theme: "vs-dark",
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 13,
      scrollBeyondLastLine: false,
    });
    const sub = editor.current.onDidChangeModelContent(() => setDirty(true));
    return () => {
      sub.dispose();
      const model = editor.current?.getModel();
      editor.current?.dispose();
      model?.dispose();
    };
  }, []);
  return (
    <div className="code-panel">
      <div className="panel-note">
        {t("jsonHelp")}{" "}
        <button
          disabled={!dirty}
          onClick={() => {
            try {
              const data = z
                .array(ruleSchema)
                .max(100)
                .parse(JSON.parse(editor.current!.getValue()));
              onChange(data);
              setDirty(false);
            } catch {
              onError("Ошибка JSON: проверьте события, действия и значения.");
            }
          }}
        >
          {t("apply")}
        </button>
      </div>
      <div ref={host} className="code-editor" />
    </div>
  );
}
