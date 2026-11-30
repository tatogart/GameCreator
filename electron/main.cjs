const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
let window;
function trusted(event) {
  return (
    window &&
    !window.isDestroyed() &&
    event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame
  );
}
app.whenReady().then(() => {
  window = new BrowserWindow({
    width: 1500,
    height: 960,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: "#101916",
    title: "GameCreator",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.session.setPermissionRequestHandler(
    (_webContents, _permission, callback) => callback(false),
  );
  ipcMain.handle("project:open", async (event) => {
    if (!trusted(event)) throw new Error("Недопустимый вызов");
    const result = await dialog.showOpenDialog(window, {
      filters: [{ name: "Проект GameCreator", extensions: ["json"] }],
      properties: ["openFile"],
    });
    if (result.canceled) return null;
    const stat = await fs.stat(result.filePaths[0]);
    if (stat.size > 8_000_000) throw new Error("Проект превышает 8 МБ");
    return fs.readFile(result.filePaths[0], "utf8");
  });
  ipcMain.handle("project:save", async (event, data) => {
    if (
      !trusted(event) ||
      !data ||
      typeof data.content !== "string" ||
      data.content.length > 20_000_000 ||
      !["json", "html"].includes(data.type)
    )
      throw new Error("Недопустимые данные");
    const result = await dialog.showSaveDialog(window, {
      defaultPath: `GameCreator.${data.type}`,
      filters: [
        {
          name: data.type === "json" ? "Проект GameCreator" : "Игра HTML5",
          extensions: [data.type],
        },
      ],
    });
    if (result.canceled || !result.filePath) return false;
    await fs.writeFile(result.filePath, data.content, "utf8");
    return true;
  });
  void window.loadFile(path.join(__dirname, "../dist/index.html"));
});
app.on("window-all-closed", () => app.quit());
