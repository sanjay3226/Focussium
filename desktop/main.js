'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { app, BrowserWindow, Menu, shell } = require('electron');

const DEFAULT_PORT = Number(process.env.FOCUSSIUM_PORT) || 41731;
const APP_DIR = app.isPackaged
    ? path.join(process.resourcesPath, 'app')
    : path.resolve(__dirname, '..');
const ICON_PATH = path.join(APP_DIR, 'icon-512.png');

const MIME_TYPES = Object.freeze({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.txt': 'text/plain; charset=utf-8'
});

const OAUTH_HOST_PATTERNS = [
    /^accounts\.google\.com$/i,
    /^apis\.google\.com$/i,
    /^([a-z0-9-]+\.)?firebaseapp\.com$/i,
    /^([a-z0-9-]+\.)?web\.app$/i
];

let mainWindow = null;
let staticServer = null;
let serverOrigin = '';

function isAllowedPopupUrl(rawUrl) {
    if (!rawUrl || rawUrl === 'about:blank') return true;
    try {
        const parsed = new URL(rawUrl);
        if (serverOrigin && parsed.origin === serverOrigin) return true;
        if (parsed.protocol === 'https:') {
            return OAUTH_HOST_PATTERNS.some((re) => re.test(parsed.hostname));
        }
    } catch {
        return false;
    }
    return false;
}

function isExternalHttpUrl(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

function resolveStaticPath(requestUrl) {
    let pathname = '/';
    try {
        const parsed = new URL(requestUrl || '/', 'http://127.0.0.1');
        pathname = decodeURIComponent(parsed.pathname);
    } catch {
        return null;
    }

    if (pathname === '/') pathname = '/index.html';

    const root = path.resolve(APP_DIR);
    const candidate = path.resolve(root, `.${pathname}`);
    if (candidate !== root && !candidate.startsWith(root + path.sep)) {
        return null;
    }
    return candidate;
}

function serveFile(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
    }

    const filePath = resolveStaticPath(req.url);
    if (!filePath) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const baseHeaders = {
            'Content-Type': contentType,
            'X-Content-Type-Options': 'nosniff',
            'Accept-Ranges': 'bytes',
            'Cache-Control': ext === '.html' || path.basename(filePath) === 'sw.js'
                ? 'no-store'
                : 'no-cache'
        };

        const rangeHeader = req.headers.range;
        if (rangeHeader && stats.size > 0) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
            if (!match) {
                res.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
                res.end();
                return;
            }

            let start = match[1] ? Number.parseInt(match[1], 10) : 0;
            let end = match[2] ? Number.parseInt(match[2], 10) : stats.size - 1;
            if (!match[1] && match[2]) {
                start = Math.max(0, stats.size - Number.parseInt(match[2], 10));
                end = stats.size - 1;
            }

            if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stats.size) {
                res.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
                res.end();
                return;
            }

            end = Math.min(end, stats.size - 1);
            res.writeHead(206, {
                ...baseHeaders,
                'Content-Range': `bytes ${start}-${end}/${stats.size}`,
                'Content-Length': end - start + 1
            });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            const stream = fs.createReadStream(filePath, { start, end });
            stream.on('error', () => res.destroy());
            stream.pipe(res);
            return;
        }

        res.writeHead(200, {
            ...baseHeaders,
            'Content-Length': stats.size
        });
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => res.destroy());
        stream.pipe(res);
    });
}

function listenOnPort(server, port) {
    return new Promise((resolve, reject) => {
        const onError = (err) => {
            server.removeListener('listening', onListening);
            reject(err);
        };
        const onListening = () => {
            server.removeListener('error', onError);
            resolve(server.address());
        };
        server.once('error', onError);
        server.once('listening', onListening);
        server.listen(port, '127.0.0.1');
    });
}

async function startLocalServer() {
    if (staticServer) return serverOrigin;

    const server = http.createServer(serveFile);
    let address;
    try {
        address = await listenOnPort(server, DEFAULT_PORT);
    } catch (err) {
        if (err && err.code === 'EADDRINUSE') {
            // Fall back to an ephemeral port if the default port is already occupied.
            address = await listenOnPort(server, 0);
        } else {
            throw err;
        }
    }

    staticServer = server;
    serverOrigin = `http://localhost:${address.port}`;
    return serverOrigin;
}

function stopLocalServer() {
    if (!staticServer) return;
    const server = staticServer;
    staticServer = null;
    if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
    }
    server.close();
}

function buildAppMenu() {
    const isMac = process.platform === 'darwin';
    const template = [
        ...(isMac ? [{ role: 'appMenu' }] : []),
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' },
                { role: 'selectAll' }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                { type: 'separator' },
                { role: 'resetZoom' },
                { role: 'zoomIn' },
                { role: 'zoomOut' },
                { type: 'separator' },
                { role: 'togglefullscreen' }
            ]
        },
        { role: 'windowMenu' }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow(url) {
    const win = new BrowserWindow({
        width: 1180,
        height: 780,
        minWidth: 380,
        minHeight: 600,
        title: 'Focussium',
        backgroundColor: '#0F0E0D',
        show: false,
        autoHideMenuBar: true,
        icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            backgroundThrottling: false
        }
    });

    win.once('ready-to-show', () => {
        win.show();
    });

    win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
        if (isAllowedPopupUrl(targetUrl)) {
            return {
                action: 'allow',
                overrideBrowserWindowOptions: {
                    backgroundColor: '#0F0E0D',
                    autoHideMenuBar: true,
                    webPreferences: {
                        contextIsolation: true,
                        nodeIntegration: false,
                        sandbox: true
                    }
                }
            };
        }
        if (isExternalHttpUrl(targetUrl)) {
            shell.openExternal(targetUrl);
        }
        return { action: 'deny' };
    });

    win.webContents.on('will-navigate', (event, targetUrl) => {
        if (!isAllowedPopupUrl(targetUrl)) {
            event.preventDefault();
            if (isExternalHttpUrl(targetUrl)) {
                shell.openExternal(targetUrl);
            }
        }
    });

    win.on('closed', () => {
        if (mainWindow === win) mainWindow = null;
    });

    win.loadURL(url);
    mainWindow = win;
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (!mainWindow) return;
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
    });

    app.whenReady().then(async () => {
        buildAppMenu();
        const origin = await startLocalServer();
        createWindow(`${origin}/`);

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow(`${serverOrigin}/`);
            }
        });
    }).catch((err) => {
        console.error('Focussium failed to start:', err);
        stopLocalServer();
        app.quit();
    });

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') {
            stopLocalServer();
            app.quit();
        }
    });

    app.on('before-quit', () => {
        stopLocalServer();
    });
}
