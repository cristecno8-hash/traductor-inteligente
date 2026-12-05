# Cómo obtener el archivo `.exe` para Windows

Este proyecto ya quedó preparado para empaquetarse como aplicación de escritorio de Windows (`.exe` instalable y versión portable) usando **Electron**.

## Opción 1: Compilar el `.exe` automáticamente en GitHub (sin instalar herramientas en tu PC)

1. Sube este proyecto a un repositorio de **GitHub**.
2. Ve a la pestaña **Actions** en GitHub y selecciona **Compilar instalador Windows (.exe)**.
3. Haz clic en **Run workflow**.
4. Cuando termine, descarga el artefacto **VozLinea-Windows-EXE** (incluye el instalador `Setup.exe` y el `.exe` portable).

## Opción 2: Compilar el `.exe` en tu propia PC con Windows

Requisitos: **Node.js 20 o superior**.

1. Descarga o clona esta carpeta en tu PC y abre PowerShell o CMD dentro de ella.
2. Instala las dependencias y herramientas de empaquetado:
   ```bash
   npm install
   npm install --no-save electron electron-builder
   ```
3. Compila la aplicación y genera el `.exe`:
   ```bash
   npm run build:desktop
   npx electron-builder --config electron-builder.json --win --x64 --publish never
   ```
4. Los archivos `.exe` se generarán dentro de la carpeta `release/`.

## Configuración de la clave de API en tu PC

Antes de abrir el `.exe`, crea un archivo llamado `.env` junto al ejecutable (o en la carpeta de datos de la aplicación `%APPDATA%\VozLínea\.env`) con tu clave:

```env
GEMINI_API_KEY="TU_CLAVE_DE_API"
```
