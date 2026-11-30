import type { Rule } from "./model";
export interface FlowHost {
  addScore: (n: number) => void;
  sound: () => void;
  message: (text: string) => void;
}
export function dispatch(rules: Rule[], event: Rule["event"], host: FlowHost) {
  for (const rule of rules) {
    if (rule.event !== event) continue;
    for (const action of rule.actions) {
      switch (action.type) {
        case "score":
          host.addScore(action.value);
          break;
        case "sound":
          host.sound();
          break;
        case "message":
          host.message(action.text);
          break;
      }
    }
  }
}
