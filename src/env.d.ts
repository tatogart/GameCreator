/// <reference types="vite/client" />
interface Window {
  desktop?: {
    openProject: () => Promise<string | null>;
    saveFile: (content: string, type: "json" | "html") => Promise<boolean>;
  };
}
