// GBA PLAYER — ícones desenhados em SVG (sem emoji na interface)
// Traço consistente (24x24, currentColor). Uso:
//   HTML: <span data-icone="play"></span>  (substituído ao carregar)
//   JS:   icone("play") -> string do <svg>
(function () {
  "use strict";
  var TRA = {
    busca: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.6-4.6"/>',
    teclado: '<rect x="2" y="6" width="20" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    paleta: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.9 2-2 0-.9-.6-1.5.3-2.3.7-.6 1.7-.7 2.7-.7A4.6 4.6 0 0 0 21.6 12C21.5 7.1 17.2 3 12 3z"/><circle cx="7.6" cy="10.4" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="7.4" r="1.15" fill="currentColor" stroke="none"/><circle cx="16.4" cy="10.4" r="1.15" fill="currentColor" stroke="none"/>',
    voltar: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    salvar: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
    imagem: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.6" cy="8.6" r="1.8"/><path d="M21 15.5l-5-5L5 21.5"/>',
    telaCheia: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    volume: '<path d="M11 5L6.5 9H3v6h3.5L11 19z"/><path d="M15 9.5a4 4 0 0 1 0 5M17.8 7a7.5 7.5 0 0 1 0 10"/>',
    fechar: '<path d="M18 6L6 18M6 6l12 12"/>',
    baixar: '<path d="M12 3v11M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    enviar: '<path d="M12 14V3M7 8l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    reiniciar: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/>',
    lapis: '<path d="M17 3.5a2.8 2.8 0 1 1 3.5 3.5L8 19.5 3 21l1.5-5z"/><path d="M14.5 6l3.5 3.5"/>',
    lixo: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11.5v5M14 11.5v5"/>',
    estrela: '<path class="estrela-forma" d="M12 3.2l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.6l6-.9z"/>',
    velocimetro: '<path d="M4.5 19a9 9 0 1 1 15 0"/><path d="M12 15l4.2-4.6"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/><path d="M3 21h18"/>',
    controle: '<path d="M7.5 8h9A5.5 5.5 0 0 1 22 13.5c0 2.4-1.9 4-3.9 3.4L15.5 16h-7L5.9 16.9C3.9 17.5 2 15.9 2 13.5A5.5 5.5 0 0 1 7.5 8z"/><path d="M7 11v4M5 13h4"/><circle cx="16" cy="11.6" r=".9" fill="currentColor" stroke="none"/><circle cx="18.2" cy="13.8" r=".9" fill="currentColor" stroke="none"/>',
    certo: '<path d="M4 12.5l5 5L20 6.5"/>',
    relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    biblioteca: '<path d="M5 4a1 1 0 0 1 1-1h13v16H6a2 2 0 0 0-2 2z"/><path d="M5 19a2 2 0 0 1 2-2h12"/>',
  };
  var CHEIO = {
    play: '<path d="M8 5.2v13.6c0 .9 1 1.5 1.8 1L20 13a1.2 1.2 0 0 0 0-2L9.8 4.2C9 3.7 8 4.3 8 5.2z"/>',
    pausa: '<rect x="6" y="4.5" width="4.2" height="15" rx="1.4"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4"/>',
    acelerar: '<path d="M3.5 5.8v12.4c0 .9 1 1.4 1.7.9l7.3-6.2a1.1 1.1 0 0 0 0-1.8L5.2 4.9c-.7-.5-1.7 0-1.7.9z"/><path d="M12.5 5.8v12.4c0 .9 1 1.4 1.7.9l7.3-6.2a1.1 1.1 0 0 0 0-1.8l-7.3-6.2c-.7-.5-1.7 0-1.7.9z"/>',
    pontos: '<circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/>',
    setaCima: '<path d="M12 6.5l6.5 9h-13z"/>',
    setaBaixo: '<path d="M12 17.5l-6.5-9h13z"/>',
    setaEsquerda: '<path d="M6.5 12l9-6.5v13z"/>',
    setaDireita: '<path d="M17.5 12l-9 6.5v-13z"/>',
  };

  function icone(nome, classe) {
    var cls = "icone" + (classe ? " " + classe : "");
    if (CHEIO[nome]) {
      return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' + CHEIO[nome] + "</svg>";
    }
    return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (TRA[nome] || "") + "</svg>";
  }

  window.icone = icone;
  // Substitui os espaços reservados do HTML estático.
  document.querySelectorAll("[data-icone]").forEach(function (el) {
    el.innerHTML = icone(el.getAttribute("data-icone"));
  });
})();
