// GBA PLAYER — biblioteca, controles e saves (página pai)
// Versão só para celular: layout em pé, toque como controle principal.
(function () {
  "use strict";
  const DB = window.GBA_DB;
  const $ = (sel) => document.querySelector(sel);

  // IDs de botão do núcleo (RetroArch/mGBA)
  const BTN = { b: 0, select: 2, start: 3, up: 4, down: 5, left: 6, right: 7, a: 8, l: 10, r: 11 };
  const ROTULOS = {
    up: "Cima", down: "Baixo", left: "Esquerda", right: "Direita",
    a: "Botão A", b: "Botão B", l: "Botão L", r: "Botão R",
    start: "Start", select: "Select",
  };
  const TECLAS_PADRAO = {
    up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight",
    a: "KeyX", b: "KeyZ", l: "KeyQ", r: "KeyE", start: "Enter", select: "KeyV",
  };

  let jogos = [];
  let filtro = "todos";
  let busca = "";
  let ordenacao = "recente";
  let teclas = Object.assign({}, TECLAS_PADRAO);
  let volume = 0.8;
  let filtroGrafico = "pixel";

  let atual = null; // jogo em execução
  let rodando = false;
  let pausado = false;
  let velocidade = 1; // 1 = normal, 2 ou 4 = acelerado
  let tema = "roxo";
  let inicioSessao = 0;
  let timerTempo = null;
  let timerAutosave = null;
  let timerWatchdog = null;
  let capaCapturada = false;
  const pressionados = new Set();
  const pedidos = new Map();
  let proximoPedido = 1;

  // ---------- utilidades ----------
  let toastTimer = null;
  function toast(msg, erro) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.toggle("erro", !!erro);
    el.classList.add("mostrar");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("mostrar"), 3600);
  }
  function escapar(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function formatarTempo(seg) {
    if (!seg || seg < 60) return "menos de 1 min jogado";
    const h = Math.floor(seg / 3600);
    const m = Math.floor((seg % 3600) / 60);
    if (h > 0) return h + "h " + String(m).padStart(2, "0") + "min jogado";
    return m + " min jogado";
  }
  function formatarData(ts) {
    if (!ts) return "nunca jogado";
    const d = new Date(ts);
    const hoje = new Date();
    const mesmoDia = d.toDateString() === hoje.toDateString();
    const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (mesmoDia) return "hoje às " + hora;
    return d.toLocaleDateString("pt-BR") + " às " + hora;
  }
  function corDoJogo(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
    return h;
  }
  function sigla(nome) {
    const palavras = nome.replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    if (!palavras.length) return "GBA";
    if (palavras.length === 1) return palavras[0].slice(0, 3).toUpperCase();
    return palavras.slice(0, 3).map((p) => p[0]).join("").toUpperCase();
  }

  // ---------- temas (aparência) ----------
  const TEMAS = [
    { id: "roxo", nome: "Roxo clássico", desc: "O visual original do GBA PLAYER.",
      fundo: "#160a33", deck: "linear-gradient(160deg,#8b2ff7,#6d12e8 45%,#4c0bb8)", cor: "#7c3aed" },
    { id: "azul", nome: "Azul oceano", desc: "Azul profundo, calmo para jogar à noite.",
      fundo: "#071a33", deck: "linear-gradient(160deg,#0ea5e9,#0369a1 45%,#0c2d5e)", cor: "#0284c7" },
    { id: "verde", nome: "Verde esmeralda", desc: "Verde vivo, cara de floresta e aventura.",
      fundo: "#06231a", deck: "linear-gradient(160deg,#10b981,#047857 45%,#064e3b)", cor: "#059669" },
    { id: "vermelho", nome: "Preto e vermelho", desc: "Escuro e forte, para quem gosta de contraste.",
      fundo: "#171013", deck: "linear-gradient(160deg,#ef4444,#b91c1c 45%,#450a0a)", cor: "#dc2626" },
    { id: "claro", nome: "Claro", desc: "Fundo clarinho, ótimo durante o dia.",
      fundo: "#dfe7ff", deck: "linear-gradient(160deg,#a78bfa,#7c3aed 45%,#5b21b6)", cor: "#6d28d9" },
  ];
  function aplicarTema(id, salvar) {
    const t = TEMAS.find((x) => x.id === id) || TEMAS[0];
    tema = t.id;
    document.documentElement.dataset.tema = t.id;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t.fundo);
    if (salvar !== false) {
      try { localStorage.setItem("gba-tema", t.id); } catch (e) { /* sem armazenamento */ }
      DB.setMeta("tema", t.id).catch(() => {});
    }
    renderizarTemas();
  }
  function renderizarTemas() {
    const grade = $("#grade-temas");
    if (!grade) return;
    grade.innerHTML = TEMAS.map((t) =>
      '<button class="tema-cartao' + (t.id === tema ? " selecionado" : "") + '" data-tema="' + t.id + '" type="button" aria-pressed="' + (t.id === tema) + '">' +
        '<span class="tema-certo">' + icone("certo") + "</span>" +
        '<span class="tema-previa" style="background:' + t.fundo + '">' +
          '<span class="previa-tela"></span>' +
          '<span class="previa-deck" style="background:' + t.deck + '">' +
            '<span class="previa-dpad"></span><span class="previa-ab"><i></i><i></i></span>' +
          "</span></span>" +
        '<span class="tema-nome">' + t.nome + "</span>" +
        '<span class="tema-desc">' + t.desc + "</span>" +
      "</button>"
    ).join("");
  }

  // ---------- biblioteca ----------
  async function carregarBiblioteca() {
    try {
      jogos = await DB.getAllGames();
    } catch (err) {
      toast("Não consegui ler a biblioteca salva: " + err.message, true);
      jogos = [];
    }
    renderizar();
  }

  function jogosFiltrados() {
    let lista = jogos.slice();
    if (filtro === "favoritos") lista = lista.filter((j) => j.favorite);
    if (filtro === "recentes") lista = lista.filter((j) => j.lastPlayedAt);
    if (busca) {
      const q = busca.toLowerCase();
      lista = lista.filter((j) => j.name.toLowerCase().includes(q));
    }
    if (ordenacao === "nome") lista.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    else if (ordenacao === "tempo") lista.sort((a, b) => (b.playSeconds || 0) - (a.playSeconds || 0));
    else lista.sort((a, b) => (b.lastPlayedAt || b.addedAt) - (a.lastPlayedAt || a.addedAt));
    return lista;
  }

  function cartaoHTML(jogo) {
    const hue = corDoJogo(jogo.id);
    const capa = jogo.cover
      ? '<img src="' + jogo.cover + '" alt="">'
      : '<div class="capa-gerada" style="background:linear-gradient(150deg,hsl(' + hue + ',75%,42%),hsl(' + ((hue + 60) % 360) + ',80%,26%))">' +
        '<div><div class="sigla">' + escapar(sigla(jogo.name)) + '</div>' +
        '<div class="cartucho-mini">GAME BOY ADVANCE</div></div></div>';
    return (
      '<article class="cartao" data-id="' + jogo.id + '">' +
        '<button class="menu-cartao" data-acao="menu" type="button" aria-label="Opções do jogo">' + icone("pontos") + "</button>" +
        '<button class="fav' + (jogo.favorite ? " ativo" : "") + '" data-acao="fav" type="button" aria-label="Favoritar">' + icone("estrela") + "</button>" +
        '<div class="capa" data-acao="jogar" role="button" tabindex="0" aria-label="Jogar ' + escapar(jogo.name) + '">' +
          capa + '<div class="jogar-overlay">' + icone("play") + "</div>" +
        "</div>" +
        '<div class="cartao-corpo">' +
          '<div class="cartao-nome" title="' + escapar(jogo.name) + '">' + escapar(jogo.name) + "</div>" +
          '<div class="cartao-meta">' + formatarTempo(jogo.playSeconds || 0) + "<br>Último acesso: " + formatarData(jogo.lastPlayedAt) + "</div>" +
          '<div class="cartao-acoes"><button class="btn btn-primario" data-acao="jogar" type="button">' + icone("play") + "Jogar</button></div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderizar() {
    const recentes = jogos.filter((j) => j.lastPlayedAt)
      .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt).slice(0, 4);
    const secaoRecentes = $("#secao-recentes");
    if (recentes.length && filtro === "todos" && !busca) {
      secaoRecentes.hidden = false;
      $("#grade-recentes").innerHTML = recentes.map(cartaoHTML).join("");
    } else {
      secaoRecentes.hidden = true;
      $("#grade-recentes").innerHTML = "";
    }

    const lista = jogosFiltrados();
    $("#grade").innerHTML = lista.map(cartaoHTML).join("");
    $("#vazio").hidden = jogos.length > 0;
    $("#sem-resultado").hidden = !(jogos.length > 0 && lista.length === 0);
    $("#titulo-grade").textContent =
      filtro === "favoritos" ? "Favoritos" : filtro === "recentes" ? "Recentes" : "Biblioteca";
  }

  // ---------- importar ROM ----------
  async function importarArquivos(arquivos) {
    let adicionados = 0;
    for (const arquivo of arquivos) {
      try {
        if (!/\.gba$/i.test(arquivo.name)) {
          toast('"' + arquivo.name + '" não é um arquivo .gba e foi ignorado.', true);
          continue;
        }
        if (arquivo.size > 64 * 1024 * 1024) {
          toast('"' + arquivo.name + '" é grande demais para um jogo de GBA.', true);
          continue;
        }
        const buffer = await arquivo.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        // Cabeçalho do cartucho GBA: byte fixo 0x96 no deslocamento 0xB2.
        if (bytes.length < 192 || bytes[0xB2] !== 0x96) {
          toast('"' + arquivo.name + '" não parece um jogo de Game Boy Advance válido.', true);
          continue;
        }
        const tituloHeader = new TextDecoder("ascii").decode(bytes.slice(0xA0, 0xAC)).replace(/\0/g, "").trim();
        let id;
        if (window.crypto && crypto.subtle) {
          const hash = await crypto.subtle.digest("SHA-256", buffer);
          id = Array.from(new Uint8Array(hash).slice(0, 12)).map((b) => b.toString(16).padStart(2, "0")).join("");
        } else {
          id = "j" + arquivo.size + "-" + arquivo.name.replace(/\W/g, "");
        }
        if (jogos.some((j) => j.id === id)) {
          toast('"' + arquivo.name + '" já está na biblioteca.');
          continue;
        }
        const nome = arquivo.name.replace(/\.gba$/i, "").replace(/[_-]+/g, " ").trim() || tituloHeader || "Jogo sem nome";
        const jogo = {
          id, name: nome, headerTitle: tituloHeader, rom: buffer, size: arquivo.size,
          addedAt: Date.now(), lastPlayedAt: null, playSeconds: 0, favorite: false, cover: null,
        };
        await DB.putGame(jogo);
        jogos.push(jogo);
        adicionados++;
      } catch (err) {
        toast("Erro ao importar " + arquivo.name + ": " + err.message, true);
      }
    }
    if (adicionados) {
      toast(adicionados === 1 ? "Jogo adicionado à biblioteca!" : adicionados + " jogos adicionados à biblioteca!");
      renderizar();
    }
  }

  // ---------- comunicação com o núcleo (iframe) ----------
  function enviar(msg, transfer) {
    const tela = $("#tela");
    if (tela.contentWindow) {
      tela.contentWindow.postMessage(Object.assign({ source: "gba-player-parent" }, msg), location.origin, transfer || []);
    }
  }
  function pedir(msg, timeoutMs) {
    return new Promise((resolve, reject) => {
      const reqId = proximoPedido++;
      const timer = setTimeout(() => {
        pedidos.delete(reqId);
        reject(new Error("O emulador não respondeu a tempo."));
      }, timeoutMs || 8000);
      pedidos.set(reqId, { resolve, reject, timer });
      enviar(Object.assign({}, msg, { reqId }));
    });
  }

  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    const msg = event.data || {};
    if (msg.source !== "gba-player") return;
    if (msg.type === "started") {
      if (!rodando) {
        rodando = true;
        clearTimeout(timerWatchdog);
        $("#carregando").hidden = true;
        atualizarVelocidadeUI();
        toast("Jogo rodando! Bom jogo.");
        agendarCapturaCapa();
      }
    } else if (msg.type === "status") {
      if (!rodando) $("#carregando-texto").textContent = msg.message;
    } else if (msg.type === "aguardando-toque") {
      // iOS: o botão "Toque para jogar" fica dentro do iframe; some o overlay.
      $("#carregando").hidden = true;
    } else if (msg.type === "error") {
      mostrarErroCarregamento(msg.message);
    } else if (msg.reqId && pedidos.has(msg.reqId)) {
      const p = pedidos.get(msg.reqId);
      pedidos.delete(msg.reqId);
      clearTimeout(p.timer);
      if (msg.type === "commandError") p.reject(new Error(msg.message));
      else p.resolve(msg);
    }
  });

  function mostrarErroCarregamento(mensagem) {
    clearTimeout(timerWatchdog);
    $("#carregando-spinner").hidden = true;
    $("#carregando-texto").textContent = mensagem;
    $("#carregando-detalhe").textContent = "Se continuar, volte à biblioteca e tente abrir o jogo de novo.";
    $("#carregando-acoes").hidden = false;
    $("#carregando").hidden = false;
  }

  // ---------- jogar / sair ----------
  async function jogar(jogo) {
    atual = jogo;
    rodando = false;
    pausado = false;
    velocidade = 1;
    atualizarVelocidadeUI();
    capaCapturada = !!jogo.cover;
    pressionados.clear();
    $("#jogo-nome").textContent = jogo.name;
    $("#btn-pausar").innerHTML = icone("pausa");
    
    $("#pausado").hidden = true;
    $("#carregando-spinner").hidden = false;
    $("#carregando-texto").textContent = "Carregando o jogo…";
    $("#carregando-detalhe").textContent = "Na primeira vez, o núcleo do emulador é baixado (alguns MB).";
    $("#carregando-acoes").hidden = true;
    $("#carregando").hidden = false;
    $("#biblioteca").hidden = true;
    $("#jogando").hidden = false;
    document.body.classList.add("jogando");
    aplicarFiltro();
    $("#volume").value = Math.round(volume * 100);
    $("#tela").src = "player.html?v=8&tema=" + encodeURIComponent(tema) + "&id=" + encodeURIComponent(jogo.id);
    // Watchdog: se nada acontecer, erro visível com tentar de novo (sem tela branca muda).
    clearTimeout(timerWatchdog);
    timerWatchdog = setTimeout(() => {
      if (atual === jogo && !rodando && $("#carregando").hidden) {
        // aguardando toque no iOS é estado válido; só erra se o overlay de
        // carregamento estiver visível há tempo demais (tratado no player).
      } else if (atual === jogo && !rodando) {
        mostrarErroCarregamento("O jogo demorou demais para carregar.");
      }
    }, 90000);
    jogo.lastPlayedAt = Date.now();
    DB.putGame(jogo).catch(() => {});

    inicioSessao = Date.now();
    clearInterval(timerTempo);
    timerTempo = setInterval(() => {
      if (atual && rodando && !pausado) {
        atual.playSeconds = (atual.playSeconds || 0) + 1;
        if (atual.playSeconds % 15 === 0) DB.putGame(atual).catch(() => {});
      }
    }, 1000);
    clearInterval(timerAutosave);
    timerAutosave = setInterval(() => { salvarEstado(0, true).catch(() => {}); }, 60000);
    window.scrollTo(0, 0);
  }

  async function sairDoJogo() {
    if (atual && rodando) {
      try { await salvarEstado(0, true); } catch (e) { /* sai mesmo assim */ }
      try { await pedir({ type: "flushSave" }, 2500); } catch (e) { /* idem */ }
    }
    clearInterval(timerTempo);
    clearInterval(timerAutosave);
    clearTimeout(timerWatchdog);
    if (atual) { atual.lastPlayedAt = Date.now(); await DB.putGame(atual).catch(() => {}); }
    $("#tela").src = "about:blank";
    atual = null;
    rodando = false;
    $("#jogando").classList.remove("pseudo-fs");
    document.body.classList.remove("tela-cheia");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.body.classList.remove("jogando");
    $("#jogando").hidden = true;
    $("#biblioteca").hidden = false;
    fecharModais();
    carregarBiblioteca();
  }

  function agendarCapturaCapa() {
    if (capaCapturada || !atual) return;
    setTimeout(async () => {
      if (!atual || !rodando || capaCapturada) return;
      try {
        const thumb = await capturarTela();
        if (thumb && atual && !atual.cover) {
          atual.cover = thumb;
          capaCapturada = true;
          await DB.putGame(atual);
        }
      } catch (e) { /* capa é opcional */ }
    }, 6000);
  }

  async function capturarTela() {
    const res = await pedir({ type: "screenshot" }, 6000);
    if (!res.data) return null;
    const blob = new Blob([res.data], { type: "image/png" });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 360; canvas.height = 240;
      canvas.getContext("2d").drawImage(img, 0, 0, 360, 240);
      return canvas.toDataURL("image/jpeg", 0.82);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // ---------- saves ----------
  async function salvarEstado(slot, silencioso) {
    if (!atual || !rodando) throw new Error("O jogo ainda não começou.");
    const res = await pedir({ type: "getState" });
    if (!res.data) throw new Error("Não consegui capturar o estado do jogo.");
    let thumb = null;
    try { thumb = await capturarTela(); } catch (e) { /* sem miniatura */ }
    await DB.putState(atual.id, slot, res.data, thumb);
    if (!silencioso) toast(slot === 0 ? "Autosave feito." : "Salvo no slot " + slot + ".");
  }

  async function carregarEstado(slot) {
    if (!atual) return;
    const registro = await DB.getState(atual.id, slot);
    if (!registro || !registro.data) { toast("Esse slot está vazio.", true); return; }
    const copia = registro.data.slice(0);
    await pedir({ type: "loadState", data: copia });
    toast(slot === 0 ? "Autosave carregado." : "Slot " + slot + " carregado.");
    fecharModais();
    if (pausado) alternarPausa(false);
  }

  async function renderizarSlots() {
    if (!atual) return;
    const registros = await DB.listStates(atual.id);
    const porSlot = {};
    registros.forEach((r) => { porSlot[r.slot] = r; });
    const nomes = { 0: "Autosave", 1: "Slot 1", 2: "Slot 2", 3: "Slot 3", 4: "Slot 4" };
    $("#lista-slots").innerHTML = [0, 1, 2, 3, 4].map((slot) => {
      const r = porSlot[slot];
      const thumb = r && r.thumb
        ? '<img class="slot-thumb" src="' + r.thumb + '" alt="">'
        : '<div class="slot-thumb">vazio</div>';
      return (
        '<div class="slot">' + thumb +
          '<div class="slot-info"><strong>' + nomes[slot] + "</strong>" +
          "<small>" + (r ? "Salvo em " + formatarData(r.updatedAt) : "Nenhum save aqui") + "</small></div>" +
          '<div class="slot-acoes">' +
            '<button class="btn btn-primario" data-slot-salvar="' + slot + '" type="button">Salvar</button>' +
            '<button class="btn" data-slot-carregar="' + slot + '" type="button"' + (r ? "" : " disabled") + ">Carregar</button>" +
          "</div></div>"
      );
    }).join("");
  }

  // ---------- velocidade (acelerar) ----------
  function atualizarVelocidadeUI() {
    const btn = $("#btn-acelerar");
    if (btn) {
      btn.classList.toggle("ativo", velocidade > 1);
      $("#velocidade-valor").textContent = velocidade + "×";
      btn.setAttribute("aria-label",
        "Acelerar o jogo. Velocidade atual " + velocidade + " vezes. Toque para mudar, segure para turbo");
    }
    const ferramenta = $("#btn-rapido");
    if (ferramenta) {
      ferramenta.classList.toggle("ativo", velocidade > 1);
      ferramenta.title = velocidade > 1
        ? "Acelerando " + velocidade + "× — toque para mudar"
        : "Acelerar o jogo";
    }
    const selo = $("#selo-velocidade");
    if (selo) {
      selo.classList.toggle("mostrar", velocidade > 1 && rodando);
      $("#selo-velocidade-valor").textContent = velocidade + "×";
    }
  }
  function definirVelocidade(v, avisar) {
    velocidade = v;
    enviar({ type: "fastforward", value: v });
    atualizarVelocidadeUI();
    if (avisar) toast(v > 1 ? "Jogo acelerado: " + v + "× a velocidade." : "Velocidade normal.");
  }
  function alternarVelocidade() {
    if (!rodando) { toast("Espere o jogo começar para acelerar.", true); return; }
    definirVelocidade(velocidade === 1 ? 2 : velocidade === 2 ? 4 : 1, true);
  }

  // ---------- pausa / opções ----------
  function alternarPausa(forcar) {
    if (!rodando) return;
    pausado = typeof forcar === "boolean" ? forcar : !pausado;
    enviar({ type: pausado ? "pause" : "resume" });
    $("#pausado").hidden = !pausado;
    $("#btn-pausar").innerHTML = icone(pausado ? "play" : "pausa");
    if (pausado) pedir({ type: "flushSave" }, 3000).catch(() => {});
  }
  function aplicarFiltro() {
    const moldura = $("#moldura");
    moldura.className = filtroGrafico === "pixel" ? "" : "filtro-" + filtroGrafico;
    $("#filtro").value = filtroGrafico;
  }
  function fecharModais() {
    document.querySelectorAll(".modal").forEach((m) => { m.hidden = true; });
  }

  // ---------- entrada: toque, teclado, gamepad ----------
  function apertar(nome, valor) {
    const id = BTN[nome];
    if (id === undefined || !atual) return;
    if (valor) {
      if (pressionados.has(nome)) return;
      pressionados.add(nome);
    } else {
      if (!pressionados.has(nome)) return;
      pressionados.delete(nome);
    }
    document.querySelectorAll('[data-btn="' + nome + '"]').forEach((el) =>
      el.classList.toggle("pressionado", !!valor));
    enviar({ type: "input", id, value: valor ? 1 : 0 });
  }
  function soltarTudo() {
    Array.from(pressionados).forEach((nome) => apertar(nome, false));
  }

  // Botões touch (A/B/L/R/Start/Select)
  document.querySelectorAll("[data-btn]").forEach((el) => {
    if (el.closest("#dpad")) return;
    const nome = el.dataset.btn;
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); apertar(nome, true); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) =>
      el.addEventListener(ev, (e) => { e.preventDefault(); apertar(nome, false); }));
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  });

  // D-pad com deslize e diagonais
  const dpad = $("#dpad");
  let dpadPointer = null;
  function dpadAtualizar(e) {
    const r = dpad.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const limite = 0.28;
    apertar("left", dx < -limite);
    apertar("right", dx > limite);
    apertar("up", dy < -limite);
    apertar("down", dy > limite);
  }
  dpad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dpadPointer = e.pointerId;
    dpad.setPointerCapture(e.pointerId);
    dpadAtualizar(e);
  });
  dpad.addEventListener("pointermove", (e) => {
    if (dpadPointer === e.pointerId) { e.preventDefault(); dpadAtualizar(e); }
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) =>
    dpad.addEventListener(ev, () => {
      dpadPointer = null;
      ["up", "down", "left", "right"].forEach((n) => apertar(n, false));
    }));
  dpad.addEventListener("contextmenu", (e) => e.preventDefault());

  // Teclado (configurável)
  let capturandoTecla = null;
  window.addEventListener("keydown", (e) => {
    if (capturandoTecla) {
      e.preventDefault();
      if (e.code !== "Escape") {
        teclas[capturandoTecla] = e.code;
        DB.setMeta("teclas", teclas).catch(() => {});
        toast(ROTULOS[capturandoTecla] + " agora é " + nomeTecla(e.code));
      }
      capturandoTecla = null;
      renderizarTeclas();
      return;
    }
    if (!atual || $("#jogando").hidden) return;
    if (e.code === "Escape") { alternarPausa(); return; }
    if (e.code === "KeyF" && !e.repeat) { alternarVelocidade(); return; }
    const nome = Object.keys(teclas).find((n) => teclas[n] === e.code);
    if (nome) { e.preventDefault(); if (!e.repeat) apertar(nome, true); }
  });
  window.addEventListener("keyup", (e) => {
    const nome = Object.keys(teclas).find((n) => teclas[n] === e.code);
    if (nome) { e.preventDefault(); apertar(nome, false); }
  });
  window.addEventListener("blur", soltarTudo);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && atual && rodando && !pausado) alternarPausa(true);
  });

  // Gamepad USB/Bluetooth (mapeamento padrão)
  const GAMEPAD_MAP = { 0: "a", 1: "b", 4: "l", 5: "r", 8: "select", 9: "start", 12: "up", 13: "down", 14: "left", 15: "right" };
  let gamepadAtivo = false;
  window.addEventListener("gamepadconnected", (e) => {
    gamepadAtivo = true;
    $("#status-controle").textContent = "Controle conectado: " + e.gamepad.id.slice(0, 40);
    toast("Controle conectado.");
  });
  window.addEventListener("gamepaddisconnected", () => {
    gamepadAtivo = false;
    $("#status-controle").textContent = "Toque nos controles na tela";
  });
  (function loopGamepad() {
    requestAnimationFrame(loopGamepad);
    if (!gamepadAtivo || !atual) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      Object.keys(GAMEPAD_MAP).forEach((indice) => {
        const botao = pad.buttons[indice];
        if (botao) apertar(GAMEPAD_MAP[indice], botao.pressed);
      });
      if (pad.axes.length >= 2) {
        apertar("left", pad.axes[0] < -0.45 || pressionados.has("left") && pad.buttons[14] && pad.buttons[14].pressed);
        apertar("right", pad.axes[0] > 0.45 || pressionados.has("right") && pad.buttons[15] && pad.buttons[15].pressed);
        apertar("up", pad.axes[1] < -0.45 || pressionados.has("up") && pad.buttons[12] && pad.buttons[12].pressed);
        apertar("down", pad.axes[1] > 0.45 || pressionados.has("down") && pad.buttons[13] && pad.buttons[13].pressed);
      }
      break;
    }
  })();

  // ---------- modal de teclas ----------
  function nomeTecla(code) {
    const nomes = {
      ArrowUp: "Seta para cima", ArrowDown: "Seta para baixo", ArrowLeft: "Seta para esquerda", ArrowRight: "Seta para direita",
      Enter: "Enter", Space: "Espaço", ShiftLeft: "Shift esq.", ShiftRight: "Shift dir.",
    };
    if (nomes[code]) return nomes[code];
    if (code.startsWith("Key")) return code.slice(3);
    if (code.startsWith("Digit")) return code.slice(5);
    return code;
  }
  function renderizarTeclas() {
    $("#lista-teclas").innerHTML = Object.keys(ROTULOS).map((nome) =>
      '<div class="tecla-linha"><span>' + ROTULOS[nome] + "</span>" +
      '<button class="tecla' + (capturandoTecla === nome ? " esperando" : "") + '" data-tecla="' + nome + '" type="button">' +
      (capturandoTecla === nome ? "aperte uma tecla…" : nomeTecla(teclas[nome])) + "</button></div>"
    ).join("");
  }

  // ---------- eventos da interface ----------
  function ligarEventos() {
    const inputRom = $("#arquivo-rom");
    $("#btn-adicionar").addEventListener("click", () => inputRom.click());
    $("#btn-adicionar-vazio").addEventListener("click", () => inputRom.click());
    inputRom.addEventListener("change", () => {
      importarArquivos(Array.from(inputRom.files || []));
      inputRom.value = "";
    });
    // Arrastar e soltar (útil em tela grande)
    window.addEventListener("dragover", (e) => e.preventDefault());
    window.addEventListener("drop", (e) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files.length) importarArquivos(Array.from(e.dataTransfer.files));
    });

    $("#busca").addEventListener("input", (e) => { busca = e.target.value.trim(); renderizar(); });
    document.querySelectorAll(".chip").forEach((chip) =>
      chip.addEventListener("click", () => {
        document.querySelectorAll(".chip").forEach((c) => c.classList.remove("ativo"));
        chip.classList.add("ativo");
        filtro = chip.dataset.filtro;
        renderizar();
      }));
    $("#ordenar").addEventListener("change", (e) => { ordenacao = e.target.value; renderizar(); });

    // Ações nos cartões (delegação)
    document.addEventListener("click", async (e) => {
      const menuAberto = document.querySelector(".menu-flutuante");
      const acaoEl = e.target.closest("[data-acao]");
      if (menuAberto && !e.target.closest(".menu-flutuante") && !(acaoEl && acaoEl.dataset.acao === "menu")) {
        menuAberto.remove();
      }
      const itemMenu = e.target.closest("[data-menu-acao]");
      if (itemMenu) {
        const cartao = itemMenu.closest(".cartao");
        const jogo = jogos.find((j) => j.id === cartao.dataset.id);
        const acao = itemMenu.dataset.menuAcao;
        itemMenu.closest(".menu-flutuante").remove();
        if (!jogo) return;
        if (acao === "renomear") {
          const novo = prompt("Novo nome do jogo:", jogo.name);
          if (novo && novo.trim()) { jogo.name = novo.trim(); await DB.putGame(jogo); renderizar(); }
        } else if (acao === "capa") {
          capaParaJogo = jogo;
          $("#arquivo-capa").click();
        } else if (acao === "remover") {
          if (confirm('Remover "' + jogo.name + '" da biblioteca? Os saves dele também serão apagados deste navegador.')) {
            await DB.deleteGame(jogo.id);
            await DB.deleteStatesForGame(jogo.id);
            jogos = jogos.filter((j) => j.id !== jogo.id);
            renderizar();
            toast("Jogo removido da biblioteca.");
          }
        }
        return;
      }
      if (!acaoEl) return;
      const cartao = acaoEl.closest(".cartao");
      if (!cartao) return;
      const jogo = jogos.find((j) => j.id === cartao.dataset.id);
      if (!jogo) return;
      const acao = acaoEl.dataset.acao;
      if (acao === "jogar") jogar(jogo);
      else if (acao === "fav") {
        jogo.favorite = !jogo.favorite;
        await DB.putGame(jogo);
        renderizar();
      } else if (acao === "menu") {
        const existente = cartao.querySelector(".menu-flutuante");
        if (existente) { existente.remove(); return; }
        const menu = document.createElement("div");
        menu.className = "menu-flutuante";
        menu.innerHTML =
          '<button data-menu-acao="renomear" type="button">' + icone("lapis") + 'Renomear</button>' +
          '<button data-menu-acao="capa" type="button">' + icone("imagem") + 'Trocar capa</button>' +
          '<button data-menu-acao="remover" class="perigo" type="button">' + icone("lixo") + 'Remover da biblioteca</button>';
        cartao.appendChild(menu);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.classList && e.target.classList.contains("capa")) {
        const cartao = e.target.closest(".cartao");
        const jogo = jogos.find((j) => j.id === cartao.dataset.id);
        if (jogo) jogar(jogo);
      }
    });

    let capaParaJogo = null;
    $("#arquivo-capa").addEventListener("change", async (e) => {
      const arquivo = e.target.files[0];
      e.target.value = "";
      if (!arquivo || !capaParaJogo) return;
      const leitor = new FileReader();
      leitor.onload = async () => {
        capaParaJogo.cover = leitor.result;
        await DB.putGame(capaParaJogo);
        capaParaJogo = null;
        renderizar();
        toast("Capa atualizada.");
      };
      leitor.readAsDataURL(arquivo);
    });

    // Ferramentas do jogo
    $("#btn-voltar").addEventListener("click", sairDoJogo);
    $("#btn-carregando-voltar").addEventListener("click", sairDoJogo);
    $("#btn-tentar-de-novo").addEventListener("click", () => { if (atual) jogar(atual); });
    $("#btn-pausar").addEventListener("click", () => alternarPausa());
    $("#btn-continuar").addEventListener("click", () => alternarPausa(false));
    $("#btn-rapido").addEventListener("click", alternarVelocidade);
    // Botão grande de acelerar: toque alterna 1x -> 2x -> 4x;
    // segurar entra em turbo (4x) e soltar volta à velocidade anterior.
    const btnAcelerar = $("#btn-acelerar");
    let timerSegurar = null;
    let segurandoTurbo = false;
    let velocidadeAntesTurbo = 1;
    btnAcelerar.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      try { btnAcelerar.setPointerCapture(e.pointerId); } catch (err) { /* toque sintético */ }
      segurandoTurbo = false;
      clearTimeout(timerSegurar);
      timerSegurar = setTimeout(() => {
        if (!rodando) return;
        segurandoTurbo = true;
        velocidadeAntesTurbo = velocidade;
        if (velocidade < 4) definirVelocidade(4, false);
        toast("Turbo 4× enquanto segurar.");
      }, 380);
    });
    const soltarAcelerar = (e) => {
      e.preventDefault();
      clearTimeout(timerSegurar);
      if (segurandoTurbo) {
        segurandoTurbo = false;
        definirVelocidade(velocidadeAntesTurbo, false);
      } else if (e.type === "pointerup") {
        alternarVelocidade();
      }
    };
    btnAcelerar.addEventListener("pointerup", soltarAcelerar);
    btnAcelerar.addEventListener("pointercancel", soltarAcelerar);
    btnAcelerar.addEventListener("contextmenu", (e) => e.preventDefault());
    $("#btn-capa").addEventListener("click", async () => {
      if (!atual || !rodando) { toast("Espere o jogo começar.", true); return; }
      try {
        const thumb = await capturarTela();
        if (thumb) { atual.cover = thumb; capaCapturada = true; await DB.putGame(atual); toast("Capa do jogo atualizada."); }
      } catch (err) { toast("Não consegui capturar a tela: " + err.message, true); }
    });
    // Tela cheia da TELA DO JOGO inteira (#jogando: jogo + controles),
    // nunca só da moldura — senão os controles touch somem no Android.
    // Onde a Fullscreen API não existe (Safari do iPhone), entra a tela
    // cheia própria do app (pseudo-fullscreen via CSS).
    const avisarResize = () => {
      setTimeout(() => enviar({ type: "resize" }), 60);
      setTimeout(() => enviar({ type: "resize" }), 350);
    };
    const entrarPseudoFullscreen = () => {
      $("#jogando").classList.add("pseudo-fs");
      document.body.classList.add("tela-cheia");
      window.scrollTo(0, 0);
      avisarResize();
    };
    const sairPseudoFullscreen = () => {
      $("#jogando").classList.remove("pseudo-fs");
      document.body.classList.remove("tela-cheia");
      avisarResize();
    };
    const alternarFullscreen = async () => {
      const telaJogo = $("#jogando");
      try {
        if (telaJogo.classList.contains("pseudo-fs")) {
          sairPseudoFullscreen();
        } else if (document.fullscreenElement) {
          await document.exitFullscreen();
          if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
        } else if (telaJogo.requestFullscreen && document.fullscreenEnabled !== false) {
          await telaJogo.requestFullscreen();
          // Android: deita a tela para o jogo 3:2 aproveitar o máximo.
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock("landscape").catch(() => {});
          }
        } else {
          // iPhone/Safari: sem Fullscreen API para elemento.
          entrarPseudoFullscreen();
        }
      } catch (e) {
        // API existe mas foi recusada: cai para a tela cheia do app.
        entrarPseudoFullscreen();
      }
    };
    $("#btn-tela-cheia").addEventListener("click", alternarFullscreen);
    $("#btn-sair-fullscreen").addEventListener("click", alternarFullscreen);
    document.addEventListener("fullscreenchange", () => {
      document.body.classList.toggle("tela-cheia", !!document.fullscreenElement);
      if (!document.fullscreenElement && screen.orientation && screen.orientation.unlock) {
        screen.orientation.unlock();
      }
      // Avisa o núcleo para recalcular o tamanho do canvas.
      avisarResize();
    });
    $("#volume").addEventListener("input", (e) => {
      volume = Number(e.target.value) / 100;
      enviar({ type: "volume", value: volume });
      DB.setMeta("volume", volume).catch(() => {});
    });
    $("#filtro").addEventListener("change", (e) => {
      filtroGrafico = e.target.value;
      aplicarFiltro();
      DB.setMeta("filtro", filtroGrafico).catch(() => {});
    });

    // Modal de saves
    const abrirSaves = async () => {
      if (!atual) return;
      await renderizarSlots();
      $("#modal-saves").hidden = false;
    };
    $("#btn-menu").addEventListener("click", abrirSaves);
    $("#btn-menu-deck").addEventListener("click", abrirSaves);
    $("#lista-slots").addEventListener("click", async (e) => {
      const salvar = e.target.closest("[data-slot-salvar]");
      const carregar = e.target.closest("[data-slot-carregar]");
      try {
        if (salvar) { await salvarEstado(Number(salvar.dataset.slotSalvar)); await renderizarSlots(); }
        else if (carregar && !carregar.disabled) await carregarEstado(Number(carregar.dataset.slotCarregar));
      } catch (err) { toast(err.message, true); }
    });
    $("#btn-reiniciar").addEventListener("click", () => {
      if (confirm("Reiniciar o jogo do começo? O save normal continua guardado.")) {
        enviar({ type: "restart" });
        fecharModais();
        if (pausado) alternarPausa(false);
      }
    });
    $("#btn-exportar-save").addEventListener("click", async () => {
      try {
        const res = await pedir({ type: "getSave" });
        if (!res.data) { toast("Este jogo ainda não tem save normal gravado.", true); return; }
        const blob = new Blob([res.data], { type: "application/octet-stream" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = atual.name.replace(/[^\wÀ-ÿ -]/g, "") + ".srm";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast("Save exportado.");
      } catch (err) { toast("Erro ao exportar: " + err.message, true); }
    });
    $("#btn-importar-save").addEventListener("click", () => $("#arquivo-save").click());
    $("#arquivo-save").addEventListener("change", async (e) => {
      const arquivo = e.target.files[0];
      e.target.value = "";
      if (!arquivo || !atual) return;
      if (!confirm("Importar este save vai substituir o save normal atual e reiniciar o jogo. Continuar?")) return;
      try {
        const buffer = await arquivo.arrayBuffer();
        await pedir({ type: "loadSave", data: buffer }, 10000);
        toast("Save importado. Jogo reiniciado.");
        fecharModais();
      } catch (err) { toast("Erro ao importar save: " + err.message, true); }
    });

    // Modal de aparência (temas)
    $("#btn-aparencia").addEventListener("click", () => {
      renderizarTemas();
      $("#modal-aparencia").hidden = false;
    });
    $("#grade-temas").addEventListener("click", (e) => {
      const cartao = e.target.closest("[data-tema]");
      if (!cartao) return;
      aplicarTema(cartao.dataset.tema);
      const t = TEMAS.find((x) => x.id === tema);
      toast("Tema aplicado: " + (t ? t.nome : tema) + ".");
    });

    // Modal de controles
    $("#btn-controles").addEventListener("click", () => {
      renderizarTeclas();
      $("#modal-controles").hidden = false;
    });
    $("#lista-teclas").addEventListener("click", (e) => {
      const botao = e.target.closest("[data-tecla]");
      if (!botao) return;
      capturandoTecla = botao.dataset.tecla;
      renderizarTeclas();
    });
    $("#btn-teclas-padrao").addEventListener("click", () => {
      teclas = Object.assign({}, TECLAS_PADRAO);
      DB.setMeta("teclas", teclas).catch(() => {});
      renderizarTeclas();
      toast("Teclas voltaram ao padrão.");
    });

    document.querySelectorAll("[data-fechar]").forEach((b) =>
      b.addEventListener("click", fecharModais));
    document.querySelectorAll(".modal").forEach((m) =>
      m.addEventListener("click", (e) => { if (e.target === m) fecharModais(); }));
  }

  // ---------- início ----------
  (async function iniciar() {
    ligarEventos();
    try {
      const temaSalvo = localStorage.getItem("gba-tema");
      if (temaSalvo) aplicarTema(temaSalvo, false);
    } catch (e) { /* padrão roxo */ }
    renderizarTemas();
    try {
      const salvas = await DB.getMeta("teclas", null);
      if (salvas) teclas = Object.assign({}, TECLAS_PADRAO, salvas);
      volume = await DB.getMeta("volume", 0.8);
      filtroGrafico = await DB.getMeta("filtro", "pixel");
      const temaDB = await DB.getMeta("tema", null);
      if (temaDB && temaDB !== tema) aplicarTema(temaDB, false);
    } catch (e) { /* padrões */ }
    $("#volume").value = Math.round(volume * 100);
    aplicarFiltro();
    await carregarBiblioteca();
  })();
})();
