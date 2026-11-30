const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  openProject: () => ipcRenderer.invoke("project:open"),
  saveFile: (content, type) =>
    ipcRenderer.invoke("project:save", { content, type }),
});
