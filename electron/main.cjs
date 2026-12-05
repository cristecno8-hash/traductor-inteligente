const { app, BrowserWindow, dialog, session } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

process.env.ELECTRON_MANAGED = "1";
process.env.NODE_ENV = "production";

let mainWindow = null;
let httpServer = null;

function loadEnvFromCandidates() {
  const candidates = [
    path.join(path.dirname(app.getPath("exe")), ".env"),
    path.join(app.getPath("userData"), ".env"),
    path.join(__dirname, "..", ".env"),
  ];

  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    try {
      const content = fs.readFileSync(envPath, "utf8");
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (key && !process.env[key]) {
          process.env[key] = val;
        }
      }
    } catch {
      // Ignore unreadable .env candidate
    }
  }
}

async function startEmbeddedServer() {
  loadEnvFromCandidates();

  const bundledServerPath = path.join(__dirname, "..", "dist-server", "server.mjs");
  const distDir = path.join(__dirname, "..", "dist");

  if (!fs.existsSync(bundledServerPath)) {
    throw new Error(
      "No se encontró dist-server/server.mjs. Ejecuta primero: npm run build:desktop"
    );
  }

  const serverModule = await import(pathToFileURL(bundledServerPath).href);
  const { server, port } = await serverModule.createServer({
    port: 0,
    host: "127.0.0.1",
    isProd: true,
    distDir,
  });

  httpServer = server;
  return port;
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: "VozLínea",
    autoHideMenuBar: true,
    backgroundColor: "#F7F7F5",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // Permitir acceso al micrófono para la función de grabación integrada
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === "media") {
      callback(true);
      return;
    }
    callback(false);
  });

  try {
    const port = await startEmbeddedServer();
    createWindow(port);
  } catch (err) {
    dialog.showErrorBox(
      "Error al iniciar VozLínea",
      err instanceof Error ? err.message : String(err)
    );
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && httpServer) {
      const addr = httpServer.address();
      if (addr && typeof addr === "object") {
        createWindow(addr.port);
      }
    }
  });
});

app.on("before-quit", () => {
  if (httpServer) {
    try {
      httpServer.close();
    } catch {
      // Ignore close error
    }
    httpServer = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
