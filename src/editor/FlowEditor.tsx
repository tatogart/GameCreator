import { useEffect, useRef } from "react";
import * as Blockly from "blockly/core";
import * as Ru from "blockly/msg/ru";
import { t } from "../i18n/ru";
import type { Rule } from "../engine/model";
Blockly.setLocale(
  Object.fromEntries(
    Object.entries(Ru).filter(([, value]) => typeof value === "string"),
  ) as Record<string, string>,
);
Blockly.common.defineBlocksWithJsonArray([
  {
    type: "gc_event",
    message0: "КОГДА %1 %2 %3",
    args0: [
      {
        type: "field_dropdown",
        name: "EVENT",
        options: [
          ["игра начинается", "start"],
          ["собрана монета", "coin"],
          ["достигнут финиш", "win"],
        ],
      },
      { type: "input_dummy" },
      { type: "input_statement", name: "DO" },
    ],
    colour: "#57795c",
    tooltip: "Событие запускает вложенные действия.",
  },
  {
    type: "gc_score",
    message0: "изменить очки на %1",
    args0: [
      {
        type: "field_number",
        name: "VALUE",
        value: 1,
        min: -10000,
        max: 10000,
      },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: "#8c7541",
  },
  {
    type: "gc_sound",
    message0: "воспроизвести звук монеты",
    previousStatement: null,
    nextStatement: null,
    colour: "#736295",
  },
  {
    type: "gc_message",
    message0: "показать сообщение %1",
    args0: [{ type: "field_input", name: "TEXT", text: "Уровень пройден!" }],
    previousStatement: null,
    nextStatement: null,
    colour: "#4d7b8c",
  },
]);
export default function FlowEditor({
  rules,
  state,
  onChange,
  onError,
}: {
  rules: Rule[];
  state: string;
  onChange: (rules: Rule[], state: string) => void;
  onError: (message: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const workspace = Blockly.inject(host.current!, {
      media: new URL("blockly-media/", document.baseURI).href,
      sounds: false,
      toolbox: {
        kind: "flyoutToolbox",
        contents: ["gc_event", "gc_score", "gc_sound", "gc_message"].map(
          (type) => ({ kind: "block", type }),
        ),
      },
      trashcan: true,
      scrollbars: true,
      renderer: "zelos",
      theme: Blockly.Theme.defineTheme("gc", {
        name: "gc",
        base: Blockly.Themes.Classic,
        componentStyles: {
          workspaceBackgroundColour: "#182321",
          toolboxBackgroundColour: "#202d29",
          flyoutBackgroundColour: "#24342e",
          flyoutForegroundColour: "#dbe7de",
          scrollbarColour: "#52665a",
        },
      }),
    });
    try {
      if (state)
        Blockly.serialization.workspaces.load(JSON.parse(state), workspace);
      else {
        rules.forEach((rule, index) => {
          const event = workspace.newBlock("gc_event");
          event.setFieldValue(rule.event, "EVENT");
          let connection = event.getInput("DO")!.connection!;
          for (const action of rule.actions) {
            const block = workspace.newBlock("gc_" + action.type);
            if (action.type === "score")
              block.setFieldValue(action.value, "VALUE");
            if (action.type === "message")
              block.setFieldValue(action.text, "TEXT");
            connection.connect(block.previousConnection!);
            connection = block.nextConnection!;
            block.initSvg();
            block.render();
          }
          event.initSvg();
          event.render();
          event.moveBy(30, index * 190 + 20);
        });
      }
    } catch {
      onError("Не удалось восстановить блоки. Правила проекта сохранены.");
    }
    const listener = (event: Blockly.Events.Abstract) => {
      if (event.isUiEvent || event.type === Blockly.Events.FINISHED_LOADING)
        return;
      const result: Rule[] = [];
      for (const top of workspace.getTopBlocks(true)) {
        if (top.type !== "gc_event") {
          onError(t("flowInvalid"));
          return;
        }
        const actions: Rule["actions"] = [];
        let block = top.getInputTargetBlock("DO");
        while (block) {
          if (actions.length >= 50) {
            onError("В событии допускается не более 50 действий.");
            return;
          }
          switch (block.type) {
            case "gc_score":
              actions.push({
                type: "score",
                value: Number(block.getFieldValue("VALUE")),
                text: "",
              });
              break;
            case "gc_sound":
              actions.push({ type: "sound", value: 1, text: "" });
              break;
            case "gc_message":
              actions.push({
                type: "message",
                value: 1,
                text: String(block.getFieldValue("TEXT")),
              });
              break;
          }
          block = block.getNextBlock();
        }
        result.push({
          event: top.getFieldValue("EVENT") as Rule["event"],
          actions,
        });
      }
      if (result.length > 100) {
        onError("Допускается не более 100 событий.");
        return;
      }
      change.current(
        result,
        JSON.stringify(Blockly.serialization.workspaces.save(workspace)),
      );
    };
    workspace.addChangeListener(listener);
    const observer = new ResizeObserver(() => Blockly.svgResize(workspace));
    observer.observe(host.current!);
    return () => {
      observer.disconnect();
      workspace.removeChangeListener(listener);
      workspace.dispose();
    };
  }, []);
  return <div className="flow-editor" ref={host} />;
}
