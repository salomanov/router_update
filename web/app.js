// GRouter Control Center - Modernized Frontend
// State Management
let routerHost = "http://192.168.1.1:8089";
let isConnected = false;
let refreshIntervalId = null;
const REFRESH_RATE_MS = 6000; // Auto refresh every 6 seconds
let isRefreshPaused = false;
let pendingUpdate = null; // Store { service, version, url, isOpkg, command }

let lastServicesData = null;
let lastCatalogData = null;
let lastVersionsData = null;
let lastOpkgVersionsData = null;
let isUpstreamFetching = false;

// Command History State
let commandHistory = [];
let historyIndex = -1;

// Service Meta Information
const SERVICE_METADATA = {
    "ttyd": { name: "Web Terminal (ttyd / PuTTY)", desc: "Полноценный веб-терминал SSH/PuTTY в браузере", git: "https://github.com/tsl0922/ttyd" },
    "dropbear": { name: "SSH (Dropbear)", desc: "Сервер удаленного доступа SSH", git: "https://github.com/mkj/dropbear" },
    "nfqws2": { name: "nfqws2 (zapret)", desc: "Обход систем фильтрации DPI / zapret", git: "https://github.com/bol-van/zapret" },
    "tg-ws-proxy": { name: "tg-ws-proxy", desc: "Прокси Telegram MTProto WebSockets (Go)", git: "https://github.com/spatiumstas/tg-ws-proxy-go" },
    "mosquitto": { name: "Mosquitto MQTT", desc: "Брокер сообщений для умного дома", git: "https://github.com/eclipse-mosquitto/mosquitto" },
    "nfqws-web": { name: "Веб-интерфейс nfqws (Web UI)", desc: "Официальная веб-панель nfqws / zapret (порт 90)", git: "https://github.com/nfqws/nfqws-keenetic-web", port: 90 },
    "tuya-mqtt-calibrator": { name: "Tuya MQTT Calibrator", desc: "Калибратор Tuya датчиков", git: "https://github.com/salomanov/Tuya" },
    "usque": { name: "Usque SOCKS5", desc: "SOCKS5 прокси-клиент", git: "https://github.com/Diniboy1123/usque" },
    "tailscale": { name: "Tailscale VPN", desc: "Mesh VPN / Exit Node для удаленного доступа", git: "https://github.com/tailscale/tailscale" },
    "3proxy": { name: "3proxy", desc: "Универсальный HTTPS/SOCKS5 прокси-сервер", git: "https://github.com/3proxy/3proxy" },
    "adguardhome": { name: "AdGuard Home", desc: "DNS-сервер блокировки рекламы и трекеров", git: "https://github.com/AdguardTeam/AdGuardHome" },
    "transmission": { name: "Transmission", desc: "Торрент-клиент с веб-интерфейсом", git: "https://github.com/transmission/transmission" },
    "stubby": { name: "Stubby DNS", desc: "Шифрование DNS-over-TLS (DoT)", git: "https://github.com/dnsprivacy/stubby" },
    "iperf3": { name: "iPerf3", desc: "Тестирование пропускной способности сети", git: "https://github.com/esnet/iperf" },
    "opds": { name: "NanoOPDS Library", desc: "Сверхлегкий OPDS-сервер электронных книг", git: "https://github.com/salomanov/opds", port: 8085 },
    "sing-box": { name: "sing-box (Transparent Proxy)", desc: "Прозрачный TCP/UDP редирект -> Usque SOCKS5", git: "https://github.com/SagerNet/sing-box" },
    "nfqws2-ui": { name: "nfqws2-ui (zemidala)", desc: "Веб-интерфейс nfqws с автоподбором стратегий (порт 8090)", git: "https://github.com/zemidala/nfqws2-ui", port: 8090 },
    "router-api": { name: "GRouter Control Center (API)", desc: "Веб-панель и REST API управления роутером (порт 8089)", git: "https://github.com/salomanov/router_update", port: 8089 },
    "agybot": { name: "Agy_bot (Telegram AI Bot)", desc: "Telegram-бот мониторинга и управления роутером" },
    "cloudpub": { name: "CloudPub Tunnel", desc: "Публикация локальных сервисов (OPDS) наружу", git: "https://cloudpub.ru" },
    "thermo_logger": { name: "Thermo Logger (MQTT)", desc: "Логгер датчиков температуры через MQTT" },
    "thr316d_logger": { name: "THR316D Logger (MQTT)", desc: "Логгер реле/термостата Sonoff THR316D" },
    "ipsets": { name: "IPSets (META / AI Routing)", desc: "Наборы IP для прозрачного проксирования" },
    "ytggc": { name: "YouTube GGC Guard (iptables)", desc: "Мгновенный TCP-RESET для мёртвых узлов YouTube GGC" },
    "cron": { name: "Cron (Планировщик)", desc: "Системный планировщик задач Entware" },
    "swap": { name: "Swap (Файл подкачки)", desc: "Файл подкачки на USB-накопителе" },
    "redsocks": { name: "Redsocks (TCP Redirector)", desc: "Перенаправление TCP-трафика в SOCKS5-прокси" },
    "amneziawg": { name: "AmneziaWG VPN", desc: "Обфусцированный WireGuard-туннель (amneziawg-go)", git: "https://github.com/amnezia-vpn/amneziawg-go" },
    "xray": { name: "Xray-core", desc: "VLESS/VMess/Reality прокси-ядро", git: "https://github.com/XTLS/Xray-core" }
};

// Upstream GitHub Releases Cache (1-hour localStorage TTL; 11 repos << 60 req/hr unauth limit)
const upstreamReleases = {
    "nfqws2": { repo: "nfqws/nfqws2-keenetic", keyword: ".ipk", latest: null, url: null, error: null },
    "nfqws-web": { repo: "nfqws/nfqws-keenetic-web", keyword: ".ipk", latest: null, url: null, error: null },
    "nfqws2-ui": { repo: "zemidala/nfqws2-ui", keyword: ".ipk", latest: null, url: null, error: null },
    "tg-ws-proxy": { repo: "spatiumstas/tg-ws-proxy-go", keyword: "mipsel-3.4.ipk", latest: null, url: null, error: null },
    "usque": { repo: "Diniboy1123/usque", keyword: "mipsle.zip", latest: null, url: null, error: null },
    "sing-box": { repo: "SagerNet/sing-box", keyword: "mipsle", latest: null, url: null, error: null },
    "tailscale": { repo: "tailscale/tailscale", keyword: "", latest: null, url: null, error: null },
    "ttyd": { repo: "tsl0922/ttyd", keyword: "mipsel", latest: null, url: null, error: null },
    "mosquitto": { repo: "eclipse-mosquitto/mosquitto", keyword: "", latest: null, url: null, error: null },
    "xray": { repo: "XTLS/Xray-core", keyword: "mips32le", latest: null, url: null, error: null },
    "amneziawg": { repo: "amnezia-vpn/amneziawg-go", keyword: "", latest: null, url: null, error: null }
};

// DOM Elements
const hostInput = document.getElementById("router-host");
const btnConnect = document.getElementById("btn-connect");
const connectionStatus = document.getElementById("connection-status");
const btnRefresh = document.getElementById("btn-refresh");
const btnOpkgUpdate = document.getElementById("btn-opkg-update");
const servicesTbody = document.getElementById("services-tbody");
const consoleOutput = document.getElementById("console-output");
const btnClearConsole = document.getElementById("btn-clear-console");

// Auth Elements
const authHeaderSection = document.getElementById("auth-header-section");
const currentUserName = document.getElementById("current-user-name");
const btnLogout = document.getElementById("btn-logout");
const loginModal = document.getElementById("login-modal");
const loginForm = document.getElementById("login-form");
const loginUsernameInput = document.getElementById("login-username");
const loginPasswordInput = document.getElementById("login-password");
const loginErrorMsg = document.getElementById("login-error-msg");

// Tab Navigation Elements
const tabBtnInstalled = document.getElementById("tab-btn-installed");
const tabBtnCatalog = document.getElementById("tab-btn-catalog");
const tabBtnTerminal = document.getElementById("tab-btn-terminal");
const tabInstalledView = document.getElementById("tab-installed-view");
const tabCatalogView = document.getElementById("tab-catalog-view");
const tabTerminalView = document.getElementById("tab-terminal-view");
const installedCount = document.getElementById("installed-count");
const catalogCount = document.getElementById("catalog-count");
const catalogTbody = document.getElementById("catalog-tbody");

// Terminal Elements
const terminalIframe = document.getElementById("terminal-iframe");
const btnRestartTtyd = document.getElementById("btn-restart-ttyd");
const btnFullscreenTerminal = document.getElementById("btn-fullscreen-terminal");
const ttydStatusBadge = document.getElementById("ttyd-status-badge");

// Command Executor Elements
const cmdInput = document.getElementById("cmd-input");
const btnRunCmd = document.getElementById("btn-run-cmd");

// Modals
const helpModal = document.getElementById("help-modal");
const btnCloseModal = document.getElementById("btn-close-modal");
const btnModalOk = document.getElementById("btn-modal-ok");
const confirmModal = document.getElementById("confirm-modal");
const btnCloseConfirm = document.getElementById("btn-confirm-close");
const btnConfirmCancel = document.getElementById("btn-confirm-no");
const btnConfirmYes = document.getElementById("btn-confirm-yes");

// --- Token & Authentication Helpers ---

function getToken() {
    return localStorage.getItem("grouter_token") || "";
}

function setToken(token) {
    if (token) {
        localStorage.setItem("grouter_token", token);
    } else {
        localStorage.removeItem("grouter_token");
    }
}

function showLoginModal(errorText = "", clearPassword = false) {
    if (loginModal) {
        const wasActive = loginModal.classList.contains("active");
        loginModal.classList.add("active");
        if (loginErrorMsg) {
            if (errorText) {
                loginErrorMsg.textContent = errorText;
                loginErrorMsg.style.display = "block";
            } else {
                loginErrorMsg.style.display = "none";
            }
        }
        if (loginPasswordInput && (!wasActive || clearPassword)) {
            loginPasswordInput.value = "";
            loginPasswordInput.focus();
        }
    }
}

function hideLoginModal() {
    if (loginModal) {
        loginModal.classList.remove("active");
    }
}

async function apiRequest(endpoint, options = {}) {
    const url = endpoint.startsWith("http") ? endpoint : `${routerHost}${endpoint}`;
    options.headers = options.headers || {};
    
    const token = getToken();
    if (token) {
        options.headers["Authorization"] = `Bearer ${token}`;
    }
    if (options.body && typeof options.body === "string" && !options.headers["Content-Type"]) {
        options.headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, options);

    if (response.status === 401) {
        stopAutoRefresh();
        setToken("");
        updateAuthUI(false);
        setConnectionState("offline");
        showLoginModal("Требуется авторизация", false);
        throw new Error("Unauthorized (401)");
    }

    if (response.status === 403) {
        // The generated password has not been changed yet
        try {
            const gate = await response.clone().json();
            if (gate && gate.error === "password_change_required") {
                showPasswordModal();
            }
        } catch (e) {
            // ignore non-JSON 403
        }
    }

    return response;
}

function updateAuthUI(isLoggedIn, username = "admin") {
    if (authHeaderSection) {
        authHeaderSection.style.display = isLoggedIn ? "flex" : "none";
        if (currentUserName) currentUserName.textContent = username;
    }
}

async function submitLogin(username, password) {
    try {
        logToConsole(`Попытка авторизации пользователя '${username}'...`);
        const resp = await fetch(`${routerHost}/api/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });

        const data = await resp.json();
        if (resp.ok && data.success && data.token) {
            setToken(data.token);
            hideLoginModal();
            updateAuthUI(true, data.username || username);
            logToConsole(`Успешная авторизация (${username})!`, "success");
            setConnectionState("online");
            if (data.must_change_password) {
                logToConsole("Пароль сгенерирован при установке — задайте свой.", "info");
                showPasswordModal();
                return true;
            }
            startAutoRefresh();
            fetchRouterStatus(true);
            return true;
        } else {
            const err = data.error || "Неверный логин или пароль";
            showLoginModal(err, true);
            logToConsole(`Ошибка авторизации: ${err}`, "error");
            return false;
        }
    } catch (e) {
        showLoginModal(`Сетевая ошибка: ${e.message}`, false);
        logToConsole(`Сбой подключения при авторизации: ${e.message}`, "error");
        return false;
    }
}

function handleLogout() {
    logToConsole("Выход из системы...");
    apiRequest("/api/logout", { method: "POST", body: "{}" }).catch(() => {});
    setToken("");
    updateAuthUI(false);
    setConnectionState("offline");
    stopAutoRefresh();
    showLoginModal();
}

// --- Password change ---

function showPasswordModal(errorText = "") {
    const modal = document.getElementById("password-modal");
    const errorEl = document.getElementById("password-error-msg");
    const oldInput = document.getElementById("old-password");
    const newInput = document.getElementById("new-password");
    const confirmInput = document.getElementById("confirm-password");
    if (oldInput) oldInput.value = "";
    if (newInput) newInput.value = "";
    if (confirmInput) confirmInput.value = "";
    if (errorEl) {
        errorEl.textContent = errorText;
        errorEl.style.display = errorText ? "block" : "none";
    }
    if (modal) modal.classList.add("active");
    if (oldInput) oldInput.focus();
}

function hidePasswordModal() {
    const modal = document.getElementById("password-modal");
    if (modal) modal.classList.remove("active");
}

async function submitPasswordChange() {
    const oldInput = document.getElementById("old-password");
    const newInput = document.getElementById("new-password");
    const confirmInput = document.getElementById("confirm-password");
    const oldPassword = oldInput ? oldInput.value : "";
    const newPassword = newInput ? newInput.value : "";
    const confirmPassword = confirmInput ? confirmInput.value : "";

    if (newPassword.length < 10) {
        showPasswordModal("Новый пароль должен быть не короче 10 символов");
        return;
    }
    if (newPassword !== confirmPassword) {
        showPasswordModal("Пароли не совпадают");
        return;
    }

    try {
        const resp = await apiRequest("/api/password", {
            method: "POST",
            body: JSON.stringify({ old_password: oldPassword, new_password: newPassword })
        });
        const data = await resp.json();
        if (resp.ok && data.success) {
            hidePasswordModal();
            logToConsole("Пароль изменён. Войдите заново.", "success");
            setToken("");
            updateAuthUI(false);
            setConnectionState("offline");
            stopAutoRefresh();
            showLoginModal("Пароль изменён — войдите с новым паролем");
        } else {
            showPasswordModal(data.error || "Не удалось изменить пароль");
        }
    } catch (e) {
        showPasswordModal(`Сетевая ошибка: ${e.message}`);
    }
}

// --- Tab Navigation ---

function switchTab(targetTab) {
    if (tabBtnInstalled) tabBtnInstalled.classList.remove("active");
    if (tabBtnCatalog) tabBtnCatalog.classList.remove("active");
    if (tabBtnTerminal) tabBtnTerminal.classList.remove("active");

    if (tabInstalledView) tabInstalledView.style.display = "none";
    if (tabCatalogView) tabCatalogView.style.display = "none";
    if (tabTerminalView) tabTerminalView.style.display = "none";

    if (targetTab === "installed") {
        if (tabBtnInstalled) tabBtnInstalled.classList.add("active");
        if (tabInstalledView) tabInstalledView.style.display = "block";
    } else if (targetTab === "catalog") {
        if (tabBtnCatalog) tabBtnCatalog.classList.add("active");
        if (tabCatalogView) tabCatalogView.style.display = "block";
    } else if (targetTab === "terminal") {
        if (tabBtnTerminal) tabBtnTerminal.classList.add("active");
        if (tabTerminalView) tabTerminalView.style.display = "block";
        initTerminalView();
    }
}

function initTerminalView() {
    let host = window.location.hostname || "192.168.1.1";
    try {
        const u = new URL(routerHost);
        if (u.hostname) host = u.hostname;
    } catch (e) {}

    const terminalUrl = `http://${host}:7681/`;
    if (btnFullscreenTerminal) {
        btnFullscreenTerminal.href = terminalUrl;
    }
    const frame = document.getElementById("terminal-iframe") || terminalIframe;
    if (frame && (!frame.src || !frame.src.includes(":7681"))) {
        frame.src = terminalUrl;
    }
}

// --- Console Logger with Memory Bounds (Max 100 lines) ---

function logToConsole(message, type = "info") {
    if (!consoleOutput) return;
    const line = document.createElement("div");
    line.className = `console-line ${type}`;
    const timestamp = new Date().toLocaleTimeString();
    line.textContent = `[${timestamp}] ${message}`;
    consoleOutput.appendChild(line);
    
    // Cap at 100 lines to avoid DOM memory leaks
    while (consoleOutput.children.length > 100) {
        consoleOutput.removeChild(consoleOutput.firstChild);
    }
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function clearConsole() {
    if (consoleOutput) {
        consoleOutput.innerHTML = "";
        logToConsole("Консоль очищена.");
    }
}

function toggleModal(modal, show) {
    if (modal) {
        if (show) modal.classList.add("active");
        else modal.classList.remove("active");
    }
}

// --- Connection Handling ---

async function handleConnect() {
    if (btnConnect) btnConnect.disabled = true;
    routerHost = hostInput ? hostInput.value.trim().replace(/\/+$/, "") : routerHost;
    localStorage.setItem("grouter_host", routerHost);

    setConnectionState("loading");
    logToConsole(`Подключение к ${routerHost}...`);

    try {
        // If we don't have a token, prompt for login first
        if (!getToken()) {
            showLoginModal();
            setConnectionState("offline");
            if (btnConnect) btnConnect.disabled = false;
            return;
        }

        const authResp = await apiRequest("/api/auth/check");
        if (authResp.ok) {
            const authData = await authResp.json().catch(() => ({}));
            updateAuthUI(true, authData.username || "admin");
            setConnectionState("online");
            if (authData.must_change_password) {
                showPasswordModal();
            } else {
                startAutoRefresh();
                fetchRouterStatus(true);
            }
            logToConsole("Успешно подключено к роутеру!", "success");
        }
    } catch (e) {
        if (e.message && e.message.includes("401")) {
            // Already handled in apiRequest
        } else {
            setConnectionState("offline");
            logToConsole(`Не удалось подключиться: ${e.message}`, "error");
            if (window.location.protocol === "https:" && routerHost.startsWith("http:")) {
                toggleModal(helpModal, true);
            }
        }
    } finally {
        if (btnConnect) btnConnect.disabled = false;
    }
}

function setConnectionState(state) {
    if (!connectionStatus) return;
    connectionStatus.className = `status-indicator ${state}`;
    const textEl = connectionStatus.querySelector(".status-text");
    if (state === "online") {
        isConnected = true;
        if (textEl) textEl.textContent = "В сети";
        if (btnConnect) {
            btnConnect.innerHTML = `<i class="fa-solid fa-plug-circle-check"></i> Подключено`;
            btnConnect.disabled = false;
        }
    } else if (state === "loading") {
        if (textEl) textEl.textContent = "Подключение...";
    } else {
        isConnected = false;
        if (textEl) textEl.textContent = "Не подключено";
        if (btnConnect) {
            btnConnect.innerHTML = `<i class="fa-solid fa-plug"></i> Подключиться`;
            btnConnect.disabled = false;
        }
    }
}

function startAutoRefresh() {
    stopAutoRefresh();
    refreshIntervalId = setInterval(() => {
        if (!isRefreshPaused && isConnected) {
            fetchRouterStatus(false);
        }
    }, REFRESH_RATE_MS);
}

function stopAutoRefresh() {
    if (refreshIntervalId) {
        clearInterval(refreshIntervalId);
        refreshIntervalId = null;
    }
}

// Pause polling when tab is hidden to save router CPU
document.addEventListener("visibilitychange", () => {
    isRefreshPaused = document.hidden;
    if (!document.hidden && isConnected) {
        fetchRouterStatus(false);
    }
});

function pauseAutoRefresh(durationMs = 60000) {
    isRefreshPaused = true;
    setTimeout(() => { isRefreshPaused = false; }, durationMs);
}

function resumeAutoRefresh() {
    isRefreshPaused = false;
}

// --- Fetch Router Status ---

async function fetchRouterStatus(force = false) {
    try {
        const resp = await apiRequest("/api/status");
        if (!resp.ok) return;
        const data = await resp.json();

        lastServicesData = data.services_detailed || convertLegacyServices(data.services);
        lastCatalogData = data.catalog || [];
        lastVersionsData = data.versions || {};
        lastOpkgVersionsData = data.opkg_versions || {};

        const verBadge = document.getElementById("grouter-version");
        if (verBadge && data.grouter_version) {
            verBadge.textContent = `v${data.grouter_version}`;
            verBadge.style.display = "inline-block";
        }

        if (data.system) {
            renderSystemStats(data.system);
        }

        // Check ttyd status for badge
        const ttydService = lastServicesData.find(s => s.id === "ttyd");
        if (ttydStatusBadge) {
            if (ttydService && ttydService.status === "running") {
                ttydStatusBadge.className = "badge badge-success";
                ttydStatusBadge.innerHTML = `<i class="fa-solid fa-circle"></i> ttyd активен (порт 7681)`;
            } else {
                ttydStatusBadge.className = "badge badge-secondary";
                ttydStatusBadge.innerHTML = `<i class="fa-regular fa-circle"></i> ttyd остановлен`;
            }
        }

        await fetchUpstreamVersions();
        renderServicesTable(lastServicesData);
        renderCatalogTable(lastCatalogData);

    } catch (e) {
        if (!e.message || !e.message.includes("401")) {
            logToConsole(`Сбой получения статуса: ${e.message}`, "error");
        }
    }
}

function convertLegacyServices(servicesObj) {
    if (!servicesObj) return [];
    return Object.keys(servicesObj).map(id => {
        const meta = SERVICE_METADATA[id] || {};
        return {
            id,
            name: meta.name || id,
            desc: meta.desc || "",
            status: servicesObj[id],
            is_core: ["dropbear", "nfqws2", "tg-ws-proxy", "tailscale"].includes(id),
            package: id
        };
    });
}

function renderSystemStats(sys) {
    const cpuEl = document.getElementById("cpu-load");
    if (cpuEl) cpuEl.textContent = sys.cpu_load || "-- -- --";

    const ramFill = document.getElementById("ram-fill");
    const ramText = document.getElementById("ram-text");
    const ramPct = document.getElementById("ram-pct");

    if (sys.mem_total && sys.mem_total > 0) {
        const totalMb = Math.round(sys.mem_total / (1024 * 1024));
        const freeMb = Math.round(sys.mem_free / (1024 * 1024));
        const usedMb = Math.max(0, totalMb - freeMb);
        const pct = sys.mem_used_pct || Math.round((usedMb / totalMb) * 100);

        if (ramFill) ramFill.style.width = `${pct}%`;
        if (ramText) ramText.textContent = `${usedMb} / ${totalMb} MB`;
        if (ramPct) ramPct.textContent = `${pct}%`;
    }

    const diskFill = document.getElementById("disk-fill");
    const diskText = document.getElementById("disk-text");
    const diskPct = document.getElementById("disk-pct");

    if (sys.disk_used_pct !== undefined) {
        if (diskFill) diskFill.style.width = `${sys.disk_used_pct}%`;
        if (diskText) diskText.textContent = `${sys.disk_used} / ${sys.disk_total}`;
        if (diskPct) diskPct.textContent = `${sys.disk_used_pct}%`;
    }
}

// --- GitHub API Release Caching (Fix F1: 1-hour cache prevents rate limit) ---

async function fetchUpstreamVersions() {
    if (isUpstreamFetching) return;
    isUpstreamFetching = true;

    const CACHE_KEY = "grouter_github_cache";
    const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

    try {
        const cachedRaw = localStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (Date.now() - cached.timestamp < CACHE_TTL_MS && cached.data) {
                Object.keys(cached.data).forEach(s => {
                    if (upstreamReleases[s]) {
                        upstreamReleases[s].latest = cached.data[s].latest;
                        upstreamReleases[s].url = cached.data[s].url;
                    }
                });
                isUpstreamFetching = false;
                return;
            }
        }

        const cacheToSave = {};
        for (const [service, info] of Object.entries(upstreamReleases)) {
            try {
                const res = await fetch(`https://api.github.com/repos/${info.repo}/releases/latest`, {
                    headers: { "Accept": "application/vnd.github.v3+json" }
                });
                if (res.ok) {
                    const release = await res.json();
                    info.latest = release.tag_name;
                    const asset = release.assets?.find(a => a.name.includes(info.keyword));
                    info.url = asset ? asset.browser_download_url : null;
                    cacheToSave[service] = { latest: info.latest, url: info.url };
                }
            } catch (err) {
                // Ignore individual release check failure
            }
        }

        localStorage.setItem(CACHE_KEY, JSON.stringify({
            timestamp: Date.now(),
            data: cacheToSave
        }));

    } catch (e) {
        // Fallback silently if offline or blocked
    } finally {
        isUpstreamFetching = false;
    }
}

// --- Render Services Table ---

function renderServicesTable(services) {
    if (!servicesTbody) return;
    if (installedCount) installedCount.textContent = services.length;

    if (services.length === 0) {
        servicesTbody.innerHTML = `<tr><td colspan="5" class="empty-state">Нет установленных служб</td></tr>`;
        return;
    }

    servicesTbody.innerHTML = "";

    services.forEach(svc => {
        const tr = document.createElement("tr");

        // Service Name & Desc
        const tdName = document.createElement("td");
        let badgeExtra = "";
        if (svc.port) {
            badgeExtra += ` <span class="badge badge-port" title="Сетевой порт :${svc.port}">:${svc.port}</span>`;
        }
        if (svc.category === "ecosystem") {
            badgeExtra += ` <span class="badge badge-ecosystem" title="Сервис экосистемы Router_Workspace"><i class="fa-solid fa-cube"></i> Экосистема</span>`;
        }
        const gitUrl = svc.git || (SERVICE_METADATA[svc.id] && SERVICE_METADATA[svc.id].git);
        if (gitUrl && /^https?:\/\//i.test(gitUrl)) {
            badgeExtra += ` <a href="${escapeHtml(gitUrl)}" target="_blank" rel="noopener noreferrer" title="Репозиторий / релизы" style="color:var(--text-secondary);margin-left:4px;"><i class="fa-solid fa-code-branch"></i></a>`;
        }
        tdName.innerHTML = `<strong>${escapeHtml(svc.name)}</strong>${badgeExtra}<br><small style="color:var(--text-secondary)">${escapeHtml(svc.desc)}</small>`;

        // Status Badge
        const tdStatus = document.createElement("td");
        const isRunning = svc.status === "running";
        tdStatus.innerHTML = `<span class="badge ${isRunning ? "badge-success" : "badge-secondary"}"><i class="fa-solid fa-circle"></i> ${isRunning ? "Работает" : "Остановлен"}</span>`;

        // Current Version
        const tdVer = document.createElement("td");
        const curVer = lastVersionsData[svc.id] || "установлен";
        tdVer.innerHTML = `<code>${escapeHtml(curVer)}</code>`;

        // Set data-labels for mobile responsive cards
        tdName.setAttribute("data-label", "Служба");
        tdStatus.setAttribute("data-label", "Статус");
        tdVer.setAttribute("data-label", "Установлено");

        // Available Version
        const tdAvail = document.createElement("td");
        tdAvail.setAttribute("data-label", "В репозитории");

        let availVer = "--";
        let updateUrl = null;

        // The backend decides whether an update exists (it compares versions
        // properly); the browser must not compare version strings itself.
        if (svc.available_version) {
            availVer = svc.available_version;
        }
        if (upstreamReleases[svc.id] && upstreamReleases[svc.id].latest) {
            if (availVer === "--") availVer = upstreamReleases[svc.id].latest;
            updateUrl = upstreamReleases[svc.id].url;
        }
        if (availVer === "--" && svc.package) {
            const pkgKey = svc.package.split(" ")[0];
            if (lastOpkgVersionsData && lastOpkgVersionsData[pkgKey]) {
                availVer = lastOpkgVersionsData[pkgKey];
            }
        }

        const isUpdate = Boolean(svc.update_available);
        tdAvail.innerHTML = isUpdate
            ? `<span class="badge badge-warning" title="Доступно обновление"><i class="fa-solid fa-arrow-up"></i> ${escapeHtml(availVer)}</span>`
            : `<span style="color:var(--text-secondary)">${escapeHtml(availVer)}</span>`;

        // Actions
        const tdActions = document.createElement("td");
        tdActions.setAttribute("data-label", "Действия");
        const btnGroup = document.createElement("div");
        btnGroup.className = "btn-group";

        if (svc.port && svc.is_web !== false) {
            const host = window.location.hostname || "192.168.1.1";
            btnGroup.innerHTML += `<a href="http://${host}:${svc.port}/" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-xs web-open-btn" title="Открыть веб-интерфейс (порт ${svc.port})"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>`;
        }

        if (svc.has_info || svc.id === "tg-ws-proxy" || svc.id === "tailscale") {
            btnGroup.innerHTML += `<button class="btn btn-secondary btn-xs info-btn" data-svc="${escapeHtml(svc.id)}" title="Параметры подключения и статус"><i class="fa-solid fa-circle-info"></i></button>`;
        }

        if (isRunning) {
            btnGroup.innerHTML += `<button class="btn btn-secondary btn-xs action-btn" data-action="restart" data-svc="${svc.id}" title="Перезапустить"><i class="fa-solid fa-rotate-right"></i></button>`;
            btnGroup.innerHTML += `<button class="btn btn-secondary btn-xs action-btn" data-action="stop" data-svc="${svc.id}" title="Остановить"><i class="fa-solid fa-stop"></i></button>`;
        } else {
            btnGroup.innerHTML += `<button class="btn btn-primary btn-xs action-btn" data-action="start" data-svc="${svc.id}" title="Запустить"><i class="fa-solid fa-play"></i></button>`;
        }

        if (isUpdate) {
            btnGroup.innerHTML += `<button class="btn btn-warning btn-xs update-btn" data-svc="${escapeHtml(svc.id)}" data-ver="${escapeHtml(availVer)}" data-url="${escapeHtml(updateUrl || "")}" title="Обновить"><i class="fa-solid fa-cloud-arrow-down"></i></button>`;
        }

        if (svc.can_uninstall) {
            btnGroup.innerHTML += `<button class="btn btn-danger btn-xs uninstall-btn" data-svc="${svc.id}" title="Удалить службу"><i class="fa-solid fa-trash-can"></i></button>`;
        }

        tdActions.appendChild(btnGroup);

        tr.appendChild(tdName);
        tr.appendChild(tdStatus);
        tr.appendChild(tdVer);
        tr.appendChild(tdAvail);
        tr.appendChild(tdActions);

        servicesTbody.appendChild(tr);
    });

    // Attach event listeners
    servicesTbody.querySelectorAll(".action-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            if (btn.dataset.svc && btn.dataset.action) {
                controlService(btn.dataset.svc, btn.dataset.action);
            }
        });
    });

    servicesTbody.querySelectorAll(".update-btn").forEach(btn => {
        btn.addEventListener("click", () => triggerUpdate(btn.dataset.svc, btn.dataset.ver, btn.dataset.url));
    });

    servicesTbody.querySelectorAll(".uninstall-btn").forEach(btn => {
        btn.addEventListener("click", () => triggerUninstall(btn.dataset.svc));
    });

    servicesTbody.querySelectorAll(".info-btn").forEach(btn => {
        btn.addEventListener("click", () => showServiceInfoModal(btn.dataset.svc));
    });
}

// --- Render Catalog Table ---

function renderCatalogTable(catalog) {
    if (!catalogTbody) return;
    if (catalogCount) catalogCount.textContent = catalog.length;

    if (catalog.length === 0) {
        catalogTbody.innerHTML = `<tr><td colspan="4" class="empty-state">Все доступные службы уже установлены</td></tr>`;
        return;
    }

    catalogTbody.innerHTML = "";

    catalog.forEach(item => {
        const tr = document.createElement("tr");

        const tdName = document.createElement("td");
        tdName.innerHTML = `<strong>${escapeHtml(item.name)}</strong>`;

        const tdDesc = document.createElement("td");
        tdDesc.textContent = item.desc || "";

        const tdVer = document.createElement("td");
        const v = (item.package && lastOpkgVersionsData[item.package]) || "OPKG репозиторий";
        tdVer.innerHTML = `<code>${escapeHtml(v)}</code>`;

        const tdAction = document.createElement("td");
        const btn = document.createElement("button");
        btn.className = "btn btn-primary btn-sm";
        if (item.installable === false) {
            btn.className = "btn btn-secondary btn-sm";
            btn.disabled = true;
            btn.title = "Для этого пакета нет установщика в каталоге";
            btn.innerHTML = `<i class="fa-solid fa-ban"></i> Недоступно`;
        } else {
            btn.innerHTML = `<i class="fa-solid fa-download"></i> Установить`;
            btn.addEventListener("click", () => triggerCatalogInstall(item.id));
        }
        tdAction.appendChild(btn);

        tr.appendChild(tdName);
        tr.appendChild(tdDesc);
        tr.appendChild(tdVer);
        tr.appendChild(tdAction);

        catalogTbody.appendChild(tr);
    });
}

function escapeHtml(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// --- Actions & Control ---

async function controlService(service, action) {
    logToConsole(`Выполнение: ${action} службы ${service}...`);
    pauseAutoRefresh(15000);
    try {
        const resp = await apiRequest("/api/service", {
            method: "POST",
            body: JSON.stringify({ service, action })
        });
        const data = await resp.json();
        if (resp.ok && data.success) {
            logToConsole(`Служба ${service}: успешно выполнено ${action}`, "success");
        } else {
            logToConsole(`Ошибка действия ${action} для ${service}: ${data.error || data.output || "Неизвестная ошибка"}`, "error");
        }
        await fetchRouterStatus(true);
    } catch (e) {
        logToConsole(`Сетевой сбой при управлении службой: ${e.message}`, "error");
    } finally {
        resumeAutoRefresh();
    }
}

async function triggerCatalogInstall(serviceId) {
    logToConsole(`Запуск установки ${serviceId}...`);
    try {
        const resp = await apiRequest("/api/service", {
            method: "POST",
            body: JSON.stringify({ service: serviceId, action: "install" })
        });
        const data = await resp.json();
        if (data && data.task_id) {
            startTaskStreaming(data.task_id, `Установка ${serviceId}`, () => {
                logToConsole(`Установка ${serviceId} завершена.`, "success");
            });
            return;
        }
        if (resp.ok && data.success) {
            logToConsole(`Служба ${serviceId} успешно установлена!`, "success");
        } else {
            logToConsole(`Ошибка установки ${serviceId}: ${data.error || data.output}`, "error");
        }
        await fetchRouterStatus(true);
    } catch (e) {
        logToConsole(`Ошибка при отправке запроса установки: ${e.message}`, "error");
    }
}

async function triggerUninstall(serviceId) {
    if (!confirm(`Вы действительно хотите удалить службу ${serviceId}?`)) return;
    logToConsole(`Удаление службы ${serviceId}...`);
    pauseAutoRefresh(30000);
    try {
        const resp = await apiRequest("/api/service", {
            method: "POST",
            body: JSON.stringify({ service: serviceId, action: "uninstall" })
        });
        const data = await resp.json();
        if (resp.ok && data.success) {
            logToConsole(`Служба ${serviceId} успешно удалена`, "success");
        } else {
            logToConsole(`Ошибка при удалении ${serviceId}: ${data.error || data.output}`, "error");
        }
        await fetchRouterStatus(true);
    } catch (e) {
        logToConsole(`Сбой удаления: ${e.message}`, "error");
    } finally {
        resumeAutoRefresh();
    }
}

// --- Profile (desired state) actions ---

async function checkProfile() {
    logToConsole("Проверка профиля пакетов...");
    pauseAutoRefresh(30000);
    try {
        const resp = await apiRequest("/api/plan");
        const data = await resp.json();
        if (!resp.ok) {
            logToConsole(`Не удалось проверить профиль: ${data.error || resp.status}`, "error");
            return;
        }
        const summary = data.summary || {};
        if (data.in_sync) {
            logToConsole("Профиль в порядке: всё установлено и обновлено.", "success");
        } else {
            if (summary.missing && summary.missing.length) {
                logToConsole(`Не установлено: ${summary.missing.join(", ")}`, "error");
            }
            if (summary.outdated && summary.outdated.length) {
                logToConsole(`Есть обновления: ${summary.outdated.join(", ")}`, "error");
            }
            logToConsole("Нажмите «Применить профиль», чтобы доставить недостающее.");
        }
        if (data.extra && data.extra.length) {
            logToConsole(`Установлено вне профиля: ${data.extra.join(", ")}`);
        }
    } catch (e) {
        logToConsole(`Сбой проверки профиля: ${e.message}`, "error");
    } finally {
        resumeAutoRefresh();
    }
}

async function applyProfile() {
    if (!confirm("Доставить недостающие пакеты из профиля? Это может занять несколько минут.")) return;
    logToConsole("Применение профиля...");
    try {
        const resp = await apiRequest("/api/apply", { method: "POST", body: "{}" });
        const data = await resp.json();
        if (!resp.ok) {
            logToConsole(`Ошибка применения профиля: ${data.error || resp.status}`, "error");
            return;
        }
        if (data.task_id) {
            startTaskStreaming(data.task_id, "Применение профиля роутера", () => {
                logToConsole("Применение профиля завершено.", "success");
            });
            return;
        }
        (data.steps || []).forEach(step => {
            logToConsole(`[${step.ok ? "OK" : "FAIL"}] ${step.step}: ${step.output || ""}`,
                step.ok ? "info" : "error");
        });
        await fetchRouterStatus(true);
    } catch (e) {
        logToConsole(`Сбой применения профиля: ${e.message}`, "error");
    }
}


// --- Asynchronous Live Task Streaming (Console Log Window) ---
let activeTaskPollTimer = null;
let activeTaskLineCount = 0;

function showTaskModal(title) {
    const modal = document.getElementById("task-modal");
    if (!modal) return;
    const titleEl = document.getElementById("task-modal-title");
    const logsEl = document.getElementById("task-modal-logs");
    const elapsedEl = document.getElementById("task-modal-elapsed");
    const linesEl = document.getElementById("task-modal-line-count");
    const badgeEl = document.getElementById("task-modal-status-badge");
    const spinnerEl = document.getElementById("task-modal-spinner");
    const btnDone = document.getElementById("btn-task-modal-done");

    if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-gears"></i> ${escapeHtml(title)}`;
    if (logsEl) logsEl.innerHTML = "";
    if (elapsedEl) elapsedEl.textContent = "0 с";
    if (linesEl) linesEl.textContent = "Строк: 0";
    if (badgeEl) {
        badgeEl.className = "badge badge-warning";
        badgeEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Выполняется';
    }
    if (spinnerEl) spinnerEl.style.display = "inline-block";
    if (btnDone) btnDone.style.display = "none";
    toggleModal(modal, true);
}

function startTaskStreaming(taskId, taskName, onFinish) {
    showTaskModal(taskName || "Выполнение операции...");
    activeTaskLineCount = 0;
    if (activeTaskPollTimer) clearInterval(activeTaskPollTimer);

    pauseAutoRefresh(600000);

    const poll = async () => {
        try {
            const resp = await apiRequest(`/api/task/active?after=${activeTaskLineCount}`);
            if (!resp.ok) return;
            const data = await resp.json();
            if (!data.active) {
                if (activeTaskPollTimer) clearInterval(activeTaskPollTimer);
                activeTaskPollTimer = null;
                resumeAutoRefresh();
                if (onFinish) onFinish(data);
                return;
            }

            // Append new log lines smoothly
            if (data.logs && data.logs.length > 0) {
                const logsBox = document.getElementById("task-modal-logs");
                if (logsBox) {
                    data.logs.forEach(line => {
                        const lineDiv = document.createElement("div");
                        lineDiv.className = "task-log-line";
                        if (line.includes("✅") || line.includes("✓")) {
                            lineDiv.style.color = "var(--color-success)";
                        } else if (line.includes("❌") || line.includes("✗") || line.includes("ОШИБКА")) {
                            lineDiv.style.color = "var(--color-danger)";
                        } else if (line.includes("⚠") || line.includes("Предупреждение")) {
                            lineDiv.style.color = "var(--color-warning)";
                        } else if (line.includes("===") || line.includes("Шаг")) {
                            lineDiv.style.color = "var(--accent-cyan)";
                            lineDiv.style.fontWeight = "bold";
                        }
                        lineDiv.textContent = line;
                        logsBox.appendChild(lineDiv);
                    });
                    logsBox.scrollTop = logsBox.scrollHeight;
                }
                activeTaskLineCount = data.total_lines;
            }

            const elapsedEl = document.getElementById("task-modal-elapsed");
            const linesEl = document.getElementById("task-modal-line-count");
            if (elapsedEl) elapsedEl.textContent = `${data.elapsed || 0} с`;
            if (linesEl) linesEl.textContent = `Строк: ${data.total_lines || 0}`;

            if (data.status === "completed") {
                if (activeTaskPollTimer) clearInterval(activeTaskPollTimer);
                activeTaskPollTimer = null;
                const badgeEl = document.getElementById("task-modal-status-badge");
                const spinnerEl = document.getElementById("task-modal-spinner");
                const btnDone = document.getElementById("btn-task-modal-done");
                if (badgeEl) {
                    badgeEl.className = "badge badge-success";
                    badgeEl.innerHTML = '<i class="fa-solid fa-check"></i> Завершено';
                }
                if (spinnerEl) spinnerEl.style.display = "none";
                if (btnDone) btnDone.style.display = "inline-flex";
                resumeAutoRefresh();
                fetchRouterStatus(true);
                if (onFinish) onFinish(data);
            } else if (data.status === "error") {
                if (activeTaskPollTimer) clearInterval(activeTaskPollTimer);
                activeTaskPollTimer = null;
                const badgeEl = document.getElementById("task-modal-status-badge");
                const spinnerEl = document.getElementById("task-modal-spinner");
                const btnDone = document.getElementById("btn-task-modal-done");
                if (badgeEl) {
                    badgeEl.className = "badge badge-danger";
                    badgeEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Ошибка';
                }
                if (spinnerEl) spinnerEl.style.display = "none";
                if (btnDone) btnDone.style.display = "inline-flex";
                resumeAutoRefresh();
                fetchRouterStatus(true);
                if (onFinish) onFinish(data);
            }
        } catch (e) {
            console.error("Task poll error:", e);
        }
    };

    activeTaskPollTimer = setInterval(poll, 800);
    poll();
}

// --- PuTTY Terminal Key Sender & Fullscreen Handlers ---
function sendTerminalKey(keySequence) {
    const iframe = document.getElementById("terminal-iframe");
    if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage({ termInput: keySequence, type: "term-input" }, "*");
    }

    const cmdInput = document.getElementById("manual-cmd-input");
    if (cmdInput && document.activeElement === cmdInput) {
        if (keySequence === "\x03") {
            cmdInput.value = "";
        } else if (keySequence === "\t") {
            const val = cmdInput.value.trim();
            const hints = ["free -m", "df -h /opt", "uptime", "ps", "ip a", "opkg update", "opkg list-installed"];
            const match = hints.find(h => h.startsWith(val));
            if (match) cmdInput.value = match;
        } else if (keySequence === "\r" || keySequence === "\n") {
            runManualCommand(cmdInput.value.trim());
        }
    }
}

async function updateAll() {
    if (!confirm("Обновить все установленные пакеты? Панель может быть недоступна несколько минут.")) return;
    logToConsole("Обновление всех пакетов...");
    try {
        const resp = await apiRequest("/api/update_all", { method: "POST", body: "{}" });
        const data = await resp.json();
        if (!resp.ok) {
            logToConsole(`Ошибка обновления: ${data.error || resp.status}`, "error");
            return;
        }
        if (data.task_id) {
            startTaskStreaming(data.task_id, "Комплексное обновление пакетов", () => {
                logToConsole("Комплексное обновление завершено.", "success");
            });
            return;
        }
        // Fallback for synchronous results
        (data.results || []).forEach(r => {
            logToConsole(`${r.target}: ${r.state}${r.available ? " -> " + r.available : ""}`,
                r.state === "error" ? "error" : "info");
        });
        const s = data.summary || {};
        logToConsole(`Обновлено: ${s.updated || 0}, актуальных: ${s.up_to_date || 0}, ошибок: ${s.errors || 0}`,
            s.errors ? "error" : "success");
        await fetchRouterStatus(true);
    } catch (e) {
        logToConsole(`Сбой обновления: ${e.message}`, "error");
    }
}

function triggerUpdate(service, version, url) {    pendingUpdate = { service, version, url };
    const textEl = document.getElementById("confirm-modal-text");
    const detEl = document.getElementById("confirm-modal-details");
    if (textEl) textEl.textContent = `Обновить службу ${service} до версии ${version}?`;
    if (detEl) detEl.textContent = url ? `Источник: ${url}` : "Источник: репозиторий OPKG";
    toggleModal(confirmModal, true);
}

async function executePendingUpdate() {
    toggleModal(confirmModal, false);
    if (!pendingUpdate) return;
    const { service, version, url } = pendingUpdate;
    logToConsole(`Запуск обновления ${service} до ${version}...`);
    pauseAutoRefresh(60000);
    try {
        const resp = await apiRequest("/api/update", {
            method: "POST",
            body: JSON.stringify({ service, version, url })
        });
        const data = await resp.json();
        if (resp.ok && data.success) {
            logToConsole(`Обновление ${service} успешно завершено!`, "success");
        } else {
            logToConsole(`Ошибка обновления ${service}: ${data.error || data.output}`, "error");
        }
        await fetchRouterStatus(true);
    } catch (e) {
        logToConsole(`Сбой обновления: ${e.message}`, "error");
    } finally {
        resumeAutoRefresh();
        pendingUpdate = null;
    }
}

// --- Quick Command Execution ---

async function runManualCommand(cmd) {
    if (!cmd) cmd = cmdInput ? cmdInput.value.trim() : "";
    if (!cmd) return;

    // Add to history
    if (!commandHistory.includes(cmd)) {
        commandHistory.push(cmd);
        if (commandHistory.length > 50) commandHistory.shift();
    }
    historyIndex = commandHistory.length;

    logToConsole(`> ${cmd}`, "system");
    if (cmdInput) cmdInput.value = "";
    if (btnRunCmd) btnRunCmd.disabled = true;

    pauseAutoRefresh(30000);
    try {
        const resp = await apiRequest("/api/exec", {
            method: "POST",
            body: JSON.stringify({ command: cmd, timeout: 120 })
        });
        const data = await resp.json();
        if (resp.ok) {
            const out = data.output ? data.output.trim() : "[Нет вывода]";
            logToConsole(out, data.success ? "info" : "error");
        } else {
            logToConsole(`Ошибка: ${data.error || "Сбой команды"}`, "error");
        }
    } catch (e) {
        logToConsole(`Ошибка выполнения команды: ${e.message}`, "error");
    } finally {
        if (btnRunCmd) btnRunCmd.disabled = false;
        resumeAutoRefresh();
    }
}


// --- Service Connection Info Modal ---

function hideServiceInfoModal() {
    const modal = document.getElementById("service-info-modal");
    if (modal) modal.classList.remove("active");
}

function copyToClipboard(text, btnElement) {
    if (!text) return;
    if (!navigator.clipboard) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
    } else {
        navigator.clipboard.writeText(text);
    }
    if (btnElement) {
        const orig = btnElement.innerHTML;
        btnElement.innerHTML = `<i class="fa-solid fa-check"></i> Скопировано`;
        btnElement.classList.add("btn-success");
        setTimeout(() => {
            btnElement.innerHTML = orig;
            btnElement.classList.remove("btn-success");
        }, 2000);
    }
}

async function showServiceInfoModal(svcId) {
    const modal = document.getElementById("service-info-modal");
    const titleEl = document.getElementById("service-info-title");
    const bodyEl = document.getElementById("service-info-body");
    if (!modal || !bodyEl) return;

    if (titleEl) titleEl.textContent = "Загрузка параметров...";
    bodyEl.innerHTML = `
        <div style="text-align: center; padding: 36px 20px;">
            <div class="spinner-small" style="display: inline-block; width: 28px; height: 28px; border-width: 3px;"></div>
            <p style="margin-top: 12px; color: var(--text-secondary); font-size: 13px;">Запрос параметров подключения к роутеру...</p>
        </div>
    `;
    modal.classList.add("active");

    try {
        const resp = await apiRequest(`/api/service/${svcId}/info`);
        if (!resp.ok) {
            bodyEl.innerHTML = `<div style="padding: 20px; text-align: center; color: #ef4444;"><i class="fa-solid fa-circle-exclamation" style="font-size: 24px; margin-bottom: 8px;"></i><p>Ошибка получения параметров (HTTP ${resp.status})</p></div>`;
            return;
        }
        const data = await resp.json();

        if (svcId === "tg-ws-proxy") {
            if (titleEl) titleEl.innerHTML = `<i class="fa-brands fa-telegram" style="color: var(--accent-cyan); margin-right: 6px;"></i> Telegram MTProto Proxy (:1443)`;
            const isRun = Boolean(data.running);
            const statusBadge = isRun
                ? `<span class="badge badge-success"><i class="fa-solid fa-circle"></i> Активен</span>`
                : `<span class="badge badge-secondary"><i class="fa-solid fa-circle"></i> Остановлен</span>`;

            let linksHtml = "";
            if (data.secret) {
                linksHtml = `
                    <div class="info-section">
                        <div class="info-section-title"><i class="fa-solid fa-link"></i> Подключение в локальной сети (Wi-Fi / LAN)</div>
                        <div class="info-link-box">
                            <span class="info-link-text">${escapeHtml(data.tg_link)}</span>
                            <button type="button" class="btn btn-secondary btn-xs copy-tg-btn" style="flex-shrink: 0;" data-copy="${escapeHtml(data.tg_link)}" title="Скопировать ссылку tg://">
                                <i class="fa-solid fa-copy"></i>
                            </button>
                        </div>
                        <div style="display: flex; gap: 8px; margin-top: 8px;">
                            <a href="${escapeHtml(data.tg_link)}" class="btn btn-primary btn-sm" style="flex: 1; justify-content: center;">
                                <i class="fa-brands fa-telegram"></i> Подключить в Telegram
                            </a>
                            <a href="${escapeHtml(data.tme_link)}" target="_blank" class="btn btn-secondary btn-sm" style="flex: 1; justify-content: center;">
                                <i class="fa-solid fa-arrow-up-right-from-square"></i> t.me/proxy
                            </a>
                        </div>
                    </div>
                `;
            } else {
                linksHtml = `
                    <div class="info-section" style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.25); border-radius: 6px; padding: 12px;">
                        <p style="margin: 0; color: #ef4444; font-size: 13px;">
                            <i class="fa-solid fa-triangle-exclamation"></i> Секрет прокси пока не сгенерирован или файл <code>/opt/etc/tg-ws-proxy/secret.conf</code> отсутствует.
                            Запустите службу или переустановите модуль.
                        </p>
                    </div>
                `;
            }

            bodyEl.innerHTML = `
                <div class="info-param-grid">
                    <div class="info-param-card">
                        <div class="info-param-label">Состояние службы</div>
                        <div class="info-param-value">${statusBadge}</div>
                    </div>
                    <div class="info-param-card">
                        <div class="info-param-label">Сетевой порт</div>
                        <div class="info-param-value">${escapeHtml(data.port || 1443)}</div>
                    </div>
                    <div class="info-param-card">
                        <div class="info-param-label">LAN IP роутера</div>
                        <div class="info-param-value">${escapeHtml(data.lan_ip || "192.168.1.1")}</div>
                    </div>
                    <div class="info-param-card">
                        <div class="info-param-label">Секретный ключ (hex)</div>
                        <div class="info-param-value" style="font-size: 11px;">${escapeHtml(data.secret || "Не задан")}</div>
                    </div>
                </div>

                ${linksHtml}

                <div class="info-section" style="margin-top: 14px;">
                    <div class="info-section-title"><i class="fa-solid fa-terminal"></i> Консольная утилита</div>
                    <p style="font-size: 12px; color: var(--text-secondary); margin: 0 0 6px 0;">
                        На самом роутере в терминале статус и ссылки можно быстро вызвать командой:
                    </p>
                    <div class="info-link-box">
                        <span class="info-link-text">tg-proxy-link</span>
                        <button type="button" class="btn btn-secondary btn-xs copy-tg-btn" style="flex-shrink: 0;" data-copy="tg-proxy-link" title="Скопировать команду">
                            <i class="fa-solid fa-copy"></i>
                        </button>
                    </div>
                </div>
            `;

        } else if (svcId === "tailscale") {
            if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-shield-halved" style="color: var(--accent-cyan); margin-right: 6px;"></i> Tailscale VPN & Exit Node`;
            const isRun = Boolean(data.running);
            const statusBadge = isRun
                ? `<span class="badge badge-success"><i class="fa-solid fa-circle"></i> Активен</span>`
                : `<span class="badge badge-secondary"><i class="fa-solid fa-circle"></i> Остановлен</span>`;

            const exitBadge = data.exit_node
                ? `<span class="badge badge-port" style="color: var(--accent-cyan);"><i class="fa-solid fa-check"></i> Exit Node включен</span>`
                : `<span style="color: var(--text-secondary); font-size: 12px;">Стандартный узел</span>`;

            let loginAlert = "";
            if (data.needs_login) {
                loginAlert = `
                    <div class="info-section" style="background: rgba(234, 179, 8, 0.12); border: 1px solid rgba(234, 179, 8, 0.3); border-radius: 6px; padding: 12px;">
                        <p style="margin: 0 0 6px 0; color: #eab308; font-size: 13px; font-weight: 600;">
                            <i class="fa-solid fa-key"></i> Требуется авторизация в сети Tailscale
                        </p>
                        <p style="margin: 0 0 8px 0; font-size: 12px; color: var(--text-secondary);">
                            Запустите мастер авторизации роутера (в терминале отобразится ссылка для входа через браузер):
                        </p>
                        <div class="info-link-box">
                            <span class="info-link-text">tailscale-login</span>
                            <button type="button" class="btn btn-secondary btn-xs copy-tg-btn" style="flex-shrink: 0;" data-copy="tailscale-login" title="Скопировать команду">
                                <i class="fa-solid fa-copy"></i>
                            </button>
                        </div>
                    </div>
                `;
            }

            let peersHtml = "";
            if (data.peers && data.peers.length > 0) {
                const list = data.peers.map(p => `
                    <div class="peer-card">
                        <div class="peer-info">
                            <i class="fa-solid fa-desktop" style="color: ${p.online ? 'var(--accent-cyan)' : 'var(--text-muted)'}"></i>
                            <div>
                                <strong>${escapeHtml(p.name)}</strong>
                                <small style="color: var(--text-secondary); margin-left: 6px;">(${escapeHtml(p.os || 'устройство')})</small>
                            </div>
                        </div>
                        <div class="peer-ip">${escapeHtml(p.ip)}</div>
                    </div>
                `).join("");
                peersHtml = `
                    <div class="info-section">
                        <div class="info-section-title"><i class="fa-solid fa-network-wired"></i> Устройства в сети Tailscale (${data.peers.length})</div>
                        <div class="peer-list">${list}</div>
                    </div>
                `;
            }

            bodyEl.innerHTML = `
                <div class="info-param-grid">
                    <div class="info-param-card">
                        <div class="info-param-label">Состояние службы</div>
                        <div class="info-param-value">${statusBadge}</div>
                    </div>
                    <div class="info-param-card">
                        <div class="info-param-label">Tailscale IPv4</div>
                        <div class="info-param-value" style="color: var(--accent-cyan);">${escapeHtml(data.ip || "Не назначен")}</div>
                    </div>
                    <div class="info-param-card">
                        <div class="info-param-label">Имя узла (MagicDNS)</div>
                        <div class="info-param-value">${escapeHtml(data.self_name || "Keenetic-Router")}</div>
                    </div>
                    <div class="info-param-card">
                        <div class="info-param-label">Режим шлюза</div>
                        <div class="info-param-value">${exitBadge}</div>
                    </div>
                </div>

                ${loginAlert}

                ${data.ip ? `
                    <div class="info-section">
                        <div class="info-section-title"><i class="fa-solid fa-id-badge"></i> Адрес роутера в Tailnet</div>
                        <div class="info-link-box">
                            <span class="info-link-text">${escapeHtml(data.ip)}</span>
                            <button type="button" class="btn btn-secondary btn-xs copy-tg-btn" style="flex-shrink: 0;" data-copy="${escapeHtml(data.ip)}" title="Скопировать IP">
                                <i class="fa-solid fa-copy"></i>
                            </button>
                        </div>
                    </div>
                ` : ''}

                ${peersHtml}

                <div class="info-section" style="margin-top: 14px;">
                    <div class="info-section-title"><i class="fa-solid fa-terminal"></i> Консольные команды</div>
                    <div style="display: flex; flex-direction: column; gap: 6px;">
                        <div class="info-link-box" style="margin-bottom: 0;">
                            <span class="info-link-text">tailscale-status</span>
                            <button type="button" class="btn btn-secondary btn-xs copy-tg-btn" style="flex-shrink: 0;" data-copy="tailscale-status" title="Скопировать">
                                <i class="fa-solid fa-copy"></i>
                            </button>
                        </div>
                        <div class="info-link-box" style="margin-bottom: 0;">
                            <span class="info-link-text">tailscale up --advertise-exit-node --accept-routes</span>
                            <button type="button" class="btn btn-secondary btn-xs copy-tg-btn" style="flex-shrink: 0;" data-copy="tailscale up --advertise-exit-node --accept-routes" title="Скопировать">
                                <i class="fa-solid fa-copy"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        } else {
            if (titleEl) titleEl.textContent = "Информация о службе " + svcId;
            bodyEl.innerHTML = `<pre style="font-size: 12px; color: #a5b4fc; background: #08070d; padding: 12px; border-radius: 6px;">${escapeHtml(JSON.stringify(data, null, 2))}</pre>`;
        }

        // Attach copy buttons
        bodyEl.querySelectorAll(".copy-tg-btn").forEach(btn => {
            btn.addEventListener("click", () => copyToClipboard(btn.dataset.copy, btn));
        });

    } catch (e) {
        bodyEl.innerHTML = `<div style="padding: 16px; color: #ef4444;"><p>Ошибка: ${escapeHtml(e.message)}</p></div>`;
    }
}

// --- Event Listeners Initialization ---

document.addEventListener("DOMContentLoaded", () => {
    // Automatically bind to current origin if served over HTTP/HTTPS
    if (window.location.origin && window.location.origin.startsWith("http")) {
        routerHost = window.location.origin;
        if (hostInput) hostInput.value = routerHost;
    } else {
        const savedHost = localStorage.getItem("grouter_host");
        if (savedHost && hostInput) {
            hostInput.value = savedHost;
            routerHost = savedHost;
        }
    }

    // Service Info Modal close listeners
    const btnServiceInfoClose = document.getElementById("btn-service-info-close");
    const btnServiceInfoOk = document.getElementById("btn-service-info-ok");
    const serviceInfoModal = document.getElementById("service-info-modal");
    if (btnServiceInfoClose) btnServiceInfoClose.addEventListener("click", hideServiceInfoModal);
    if (btnServiceInfoOk) btnServiceInfoOk.addEventListener("click", hideServiceInfoModal);
    if (serviceInfoModal) {
        serviceInfoModal.addEventListener("click", (e) => {
            if (e.target === serviceInfoModal) hideServiceInfoModal();
        });
    }
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && serviceInfoModal && serviceInfoModal.classList.contains("active")) {
            hideServiceInfoModal();
        }
    });

    // Connect button
    if (btnConnect) btnConnect.addEventListener("click", handleConnect);
    if (btnRefresh) btnRefresh.addEventListener("click", () => fetchRouterStatus(true));
    if (btnClearConsole) btnClearConsole.addEventListener("click", clearConsole);
    if (btnLogout) btnLogout.addEventListener("click", handleLogout);

    // Opkg update button
    if (btnOpkgUpdate) {
        btnOpkgUpdate.addEventListener("click", () => runManualCommand("opkg update"));
    }

    // Profile actions: check / apply / update everything
    const btnPlan = document.getElementById("btn-plan");
    const btnApply = document.getElementById("btn-apply");
    const btnUpdateAll = document.getElementById("btn-update-all");
    if (btnPlan) btnPlan.addEventListener("click", checkProfile);
    if (btnApply) btnApply.addEventListener("click", applyProfile);
    if (btnUpdateAll) btnUpdateAll.addEventListener("click", updateAll);

    // Password change
    const passwordForm = document.getElementById("password-form");
    const btnChangePassword = document.getElementById("btn-change-password");
    if (btnChangePassword) btnChangePassword.addEventListener("click", () => showPasswordModal());
    const btnPasswordClose = document.getElementById("btn-password-close");
    if (btnPasswordClose) btnPasswordClose.addEventListener("click", hidePasswordModal);
    if (passwordForm) {
        passwordForm.addEventListener("submit", (e) => {
            e.preventDefault();
            submitPasswordChange();
        });
    }

    // Quick command buttons
    document.querySelectorAll(".quick-cmd-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const cmd = btn.dataset.cmd;
            if (cmd) runManualCommand(cmd);
        });
    });

    // Run command input & keyboard
    if (btnRunCmd) btnRunCmd.addEventListener("click", () => runManualCommand());
    if (cmdInput) {
        cmdInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                runManualCommand();
            } else if (e.key === "ArrowUp") {
                if (commandHistory.length > 0 && historyIndex > 0) {
                    historyIndex--;
                    cmdInput.value = commandHistory[historyIndex];
                }
                e.preventDefault();
            } else if (e.key === "ArrowDown") {
                if (historyIndex < commandHistory.length - 1) {
                    historyIndex++;
                    cmdInput.value = commandHistory[historyIndex];
                } else {
                    historyIndex = commandHistory.length;
                    cmdInput.value = "";
                }
                e.preventDefault();
            }
        });
    }

    // Tab buttons
    if (tabBtnInstalled) tabBtnInstalled.addEventListener("click", () => switchTab("installed"));
    if (tabBtnCatalog) tabBtnCatalog.addEventListener("click", () => switchTab("catalog"));
    if (tabBtnTerminal) tabBtnTerminal.addEventListener("click", () => switchTab("terminal"));

    // Terminal restart button
    if (btnRestartTtyd) {
        btnRestartTtyd.addEventListener("click", async () => {
            await controlService("ttyd", "restart");
            setTimeout(() => {
                if (terminalIframe) {
                    const src = terminalIframe.src;
                    terminalIframe.src = "about:blank";
                    setTimeout(() => { terminalIframe.src = src; }, 500);
                }
            }, 2500);
        });
    }

    // Login Form Submit
    if (loginForm) {
        loginForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const u = loginUsernameInput ? loginUsernameInput.value.trim() : "admin";
            const p = loginPasswordInput ? loginPasswordInput.value.trim() : "";
            submitLogin(u, p);
        });
    }

    // Modals
    if (btnCloseModal) btnCloseModal.addEventListener("click", () => toggleModal(helpModal, false));
    if (btnModalOk) btnModalOk.addEventListener("click", () => toggleModal(helpModal, false));
    if (btnCloseConfirm) btnCloseConfirm.addEventListener("click", () => toggleModal(confirmModal, false));
    if (btnConfirmCancel) btnConfirmCancel.addEventListener("click", () => toggleModal(confirmModal, false));
    if (btnConfirmYes) btnConfirmYes.addEventListener("click", executePendingUpdate);

    // Live Task Modal Close Listeners
    const taskModal = document.getElementById("task-modal");
    const btnTaskModalCloseX = document.getElementById("btn-task-modal-close-x");
    const btnTaskModalDone = document.getElementById("btn-task-modal-done");
    if (btnTaskModalCloseX) btnTaskModalCloseX.addEventListener("click", () => toggleModal(taskModal, false));
    if (btnTaskModalDone) btnTaskModalDone.addEventListener("click", () => toggleModal(taskModal, false));

    // Terminal Fullscreen Toggle Listener
    const btnToggleFullscreen = document.getElementById("btn-toggle-fullscreen-term");
    if (btnToggleFullscreen) {
        btnToggleFullscreen.addEventListener("click", () => {
            const wrapper = document.getElementById("tab-terminal-view");
            if (wrapper) {
                wrapper.classList.toggle("terminal-fullscreen");
                const isFull = wrapper.classList.contains("terminal-fullscreen");
                btnToggleFullscreen.innerHTML = isFull
                    ? '<i class="fa-solid fa-compress"></i> <span class="btn-text">Свернуть</span>'
                    : '<i class="fa-solid fa-expand"></i> <span class="btn-text">На весь экран</span>';
            }
        });
    }

    // Terminal Mobile On-Screen Keys Listeners
    document.querySelectorAll(".term-key-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const key = btn.getAttribute("data-key");
            const cmd = btn.getAttribute("data-cmd");
            if (cmd) {
                sendTerminalKey(cmd);
            } else if (key === "ctrl-c") {
                sendTerminalKey("\x03");
            } else if (key === "tab") {
                sendTerminalKey("\t");
            } else if (key === "esc") {
                sendTerminalKey("\x1b");
            } else if (key === "up") {
                sendTerminalKey("\x1b[A");
            } else if (key === "down") {
                sendTerminalKey("\x1b[B");
            } else if (key === "enter") {
                sendTerminalKey("\r");
            } else if (key === "clear") {
                sendTerminalKey("clear\r");
            }
        });
    });

    // Initial check: if token exists, try connecting immediately
    if (getToken()) {
        handleConnect();
    } else {
        showLoginModal();
    }
});
