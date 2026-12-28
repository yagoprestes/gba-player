// GBA PLAYER — tela do jogo (iframe isolado)
// Roda o núcleo mGBA através do EmulatorJS (RetroArch em WebAssembly).
// Isolado num iframe para sair do jogo ser limpo: fechar o iframe encerra o núcleo.
// Comunicação com a página pai por postMessage.
(function () {
  "use strict";

  const params = new URLSearchParams(location.search);
  const gameId = params.get("id");
  const parent = window.parent;
  // iOS/iPadOS (Safari): o núcleo WebGL2 do EmulatorJS pode subir com a tela
  // branca e o áudio nasce suspenso sem gesto dentro do iframe. No iOS usamos
  // o núcleo legacy (WebGL1), sem threads, e pedimos um toque para iniciar.
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let started = false;
  let failed = false;

  function post(msg, transfer) {
    parent.postMessage(Object.assign({ source: "gba-player" }, msg), location.origin, transfer || []);
  }

  function setStatus(text) {
    const el = document.getElementById("carregando-texto");
    if (el) el.textContent = text;
    post({ type: "status", message: text });
  }

  function showError(text) {
    if (started || failed) return;
    failed = true;
    document.getElementById("carregando-player").style.display = "none";
    document.getElementById("toque-iniciar").style.display = "none";
    document.getElementById("erro-texto").textContent = text;
    document.getElementById("erro").style.display = "flex";
    post({ type: "error", message: text });
  }

  document.getElementById("btn-tentar-de-novo").addEventListener("click", () => location.reload());
  window.addEventListener("error", (e) => {
    // Falha de áudio não pode derrubar o jogo: segue sem som.
    if (e.message && /audio/i.test(e.message)) return;
    if (!started) showError("Algo falhou ao carregar o jogo" + (e.message ? " (" + e.message + ")" : "") + ". Toque em tentar de novo.");
  });
  window.addEventListener("unhandledrejection", (e) => {
    if (!started) showError("Algo falhou ao carregar o jogo. Toque em tentar de novo.");
  });

  function emu() { return window.EJS_emulator || null; }
  function gm() { const e = emu(); return e && e.gameManager ? e.gameManager : null; }

  function resumeAudio() {
    try {
      const e = emu();
      const ctx = e && e.Module && e.Module.SDL2 && e.Module.SDL2.audioContext;
      if (ctx && ctx.state === "suspended") ctx.resume();
      const al = e && e.Module && e.Module.AL && e.Module.AL.currentCtx;
      if (al && al.sources) al.sources.forEach((s) => {
        const c = s.gain && s.gain.context;
        if (c && c.state === "suspended") c.resume();
      });
    } catch (err) { /* sem áudio ainda */ }
  }
  ["touchend", "pointerup", "click"].forEach((ev) =>
    document.addEventListener(ev, resumeAudio, { passive: true }));

  async function boot() {
    if (!gameId) { showError("Nenhum jogo selecionado."); return; }
    setStatus("Lendo o jogo salvo no aparelho…");
    let game;
    try {
      game = await window.GBA_DB.getGame(gameId);
    } catch (err) {
      showError("Não consegui ler o jogo salvo no navegador: " + err.message);
      return;
    }
    if (!game || !game.rom) { showError("Jogo não encontrado na biblioteca. Volte e importe o arquivo de novo."); return; }

    const volume = await window.GBA_DB.getMeta("volume", 0.8).catch(() => 0.8);
    const blob = new Blob([game.rom], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);

    // Configuração do EmulatorJS (lida uma vez pelo loader.js)
    window.EJS_player = "#game";
    window.EJS_core = "gba"; // núcleo mGBA
    window.EJS_gameUrl = url;
    // Nome estável: é a chave do save normal (.srm) persistido pelo núcleo no navegador.
    window.EJS_gameName = "gba-player-" + game.id;
    window.EJS_gameID = 1;
    window.EJS_pathtodata = "https://cdn.emulatorjs.org/stable/data/";
    window.EJS_startOnLoaded = true;
    // Sem threads (exige SharedArrayBuffer/COOP-COEP, indisponível no
    // GitHub Pages) e, no iOS, núcleo legacy WebGL1 em vez do WebGL2,
    // que no Safari pode renderizar a tela branca.
    window.EJS_threads = false;
    if (isIOS) window.EJS_forceLegacyCores = true;
    window.EJS_language = "pt-BR";
    window.EJS_color = "#7c3aed";
    window.EJS_volume = typeof volume === "number" ? volume : 0.8;
    window.EJS_backgroundColor = "#000000";
    // Sem botões do EmulatorJS: nossa barra de ferramentas cuida de tudo.
    window.EJS_Buttons = {
      playPause: false, restart: false, mute: false, settings: false,
      fullscreen: false, saveState: false, loadState: false, screenRecord: false,
      gamepad: false, cheat: false, volume: false, saveSavFiles: false,
      loadSavFiles: false, quickSave: false, quickLoad: false, screenshot: false,
      cacheManager: false, exitEmulation: false,
    };
    // Teclado/gamepad são nossos (página pai) e chegam por simulateInput:
    // zeramos os mapeamentos internos para não duplicar entrada.
    const empty = {};
    for (let i = 0; i <= 29; i++) empty[i] = { value: "", value2: "" };
    window.EJS_defaultControls = { 0: empty, 1: {}, 2: {}, 3: {} };
    window.EJS_defaultOptions = {
      "save-save-interval": "30", // grava o save normal a cada 30s
      "virtual-gamepad": "disabled",
      "menu-bar-button": "hidden",
    };
    window.EJS_onGameStart = function () {
      started = true;
      document.getElementById("carregando-player").style.display = "none";
      document.getElementById("erro").style.display = "none";
      resumeAudio();
      post({ type: "started" });
    };

    function carregarNucleo() {
      // Safari/WebKit antigos não têm MediaRecorder e o EmulatorJS quebra
      // ao iniciar sem ele (tela branca). Stub inofensivo: não gravamos vídeo.
      if (typeof window.MediaRecorder === "undefined") {
        window.MediaRecorder = class {
          static isTypeSupported() { return false; }
          constructor() { this.state = "inactive"; }
          start() {} stop() {} pause() {} resume() {}
          addEventListener() {} removeEventListener() {}
        };
      }
      setStatus("Baixando o núcleo do emulador…");
      const script = document.createElement("script");
      script.src = "https://cdn.emulatorjs.org/stable/data/loader.js";
      script.onerror = function () {
        showError("Não consegui baixar o núcleo do emulador. Confira sua conexão com a internet e tente de novo.");
      };
      document.body.appendChild(script);

      // Progresso + watchdog: nada de tela branca muda se travar.
      let waited = 0;
      let ultimoTexto = "";
      const timer = setInterval(() => {
        waited += 500;
        const e = emu();
        if (e && e.started) {
          clearInterval(timer);
          started = true;
          document.getElementById("carregando-player").style.display = "none";
          document.getElementById("erro").style.display = "none";
          resumeAudio();
          post({ type: "started" });
        } else if (e && e.failedToStart) {
          clearInterval(timer);
          const detalhe = e.textElem && e.textElem.innerText ? " (" + e.textElem.innerText + ")" : "";
          showError("O núcleo não conseguiu iniciar este jogo" + detalhe + ". O arquivo pode estar corrompido ou não ser um jogo de GBA válido.");
        } else {
          const texto = e && e.textElem && e.textElem.innerText;
          if (texto && texto !== ultimoTexto) { ultimoTexto = texto; setStatus(texto); }
          if (waited >= 60000) {
            clearInterval(timer);
            showError("O jogo demorou demais para carregar. Confira sua conexão e toque em tentar de novo.");
          }
        }
      }, 500);
    }

    if (isIOS) {
      // Gesto dentro do iframe: libera áudio/vídeo no Safari iOS.
      document.getElementById("carregando-player").style.display = "none";
      document.getElementById("toque-iniciar").style.display = "flex";
      post({ type: "aguardando-toque" });
      document.getElementById("btn-toque-iniciar").addEventListener("click", function () {
        document.getElementById("toque-iniciar").style.display = "none";
        document.getElementById("carregando-player").style.display = "flex";
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) { const ctx = new AC(); if (ctx.state === "suspended") ctx.resume(); }
        } catch (err) { /* o núcleo cria o dele */ }
        carregarNucleo();
      }, { once: true });
    } else {
      carregarNucleo();
    }
  }

  // ---- Comandos vindos da página pai ----
  window.addEventListener("message", async (event) => {
    if (event.origin !== location.origin) return;
    const msg = event.data || {};
    if (msg.source !== "gba-player-parent") return;
    const e = emu();
    const g = gm();
    try {
      switch (msg.type) {
        case "input":
          resumeAudio();
          if (g) g.simulateInput(0, msg.id, msg.value);
          break;
        case "resize":
          if (e && e.handleResize) e.handleResize();
          window.dispatchEvent(new Event("resize"));
          break;
        case "pause": if (e) e.pause(); break;
        case "resume": resumeAudio(); if (e) e.play(); break;
        case "volume": if (e) e.setVolume(msg.value); break;
        case "fastforward": {
          // value = velocidade (1 normal, 2 ou 4 acelerado).
          // Mesmo ritual do EmulatorJS ao trocar o ratio: desliga, ajusta, religa.
          if (!g) break;
          const v = Number(msg.value) || 1;
          if (v > 1) {
            g.toggleFastForward(0);
            if (g.setFastForwardRatio) g.setFastForwardRatio(v);
            setTimeout(() => { g.toggleFastForward(1); if (e) e.isFastForward = true; }, 10);
          } else {
            g.toggleFastForward(0);
            if (e) e.isFastForward = false;
          }
          break;
        }
        case "restart": if (g) g.restart(); break;
        case "getState": {
          const state = g.getState();
          const copy = new Uint8Array(state);
          post({ type: "state", reqId: msg.reqId, data: copy.buffer }, [copy.buffer]);
          break;
        }
        case "loadState":
          g.loadState(new Uint8Array(msg.data));
          post({ type: "loaded", reqId: msg.reqId });
          break;
        case "screenshot": {
          const png = await g.screenshot();
          const copy = new Uint8Array(png);
          post({ type: "screenshot", reqId: msg.reqId, data: copy.buffer }, [copy.buffer]);
          break;
        }
        case "getSave": {
          const save = g.getSaveFile(true);
          if (!save) { post({ type: "save", reqId: msg.reqId, data: null }); break; }
          const copy = new Uint8Array(save);
          post({ type: "save", reqId: msg.reqId, data: copy.buffer }, [copy.buffer]);
          break;
        }
        case "loadSave": {
          const path = g.getSaveFilePath();
          g.FS.writeFile(path, new Uint8Array(msg.data));
          g.loadSaveFiles();
          g.restart();
          post({ type: "loaded", reqId: msg.reqId });
          break;
        }
        case "flushSave":
          if (g) g.saveSaveFiles();
          post({ type: "flushed", reqId: msg.reqId });
          break;
      }
    } catch (err) {
      post({ type: "commandError", reqId: msg.reqId, message: String(err && err.message || err) });
    }
  });

  boot().catch((err) => showError("Erro ao iniciar o jogo: " + (err && err.message || err)));
})();
