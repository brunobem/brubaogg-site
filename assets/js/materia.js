// Pagina de materia (molde novo). Ajudas pequenas; sem JavaScript a pagina continua inteira.
// 1. O indice ("Neste texto") vem fechado, bom para o celular; em tela larga ele mora na lateral e ja abre.
// 2. O botao "voltar ao indice" so aparece quando o indice ja ficou para tras E a pessoa rola para cima (quem esta lendo para baixo
//    nao tem botao em cima do texto), e some quando o fim da materia (botoes, assuntos, compartilhar) entra na tela.
// 3. O botao leva ao indice ja aberto, com uma folga acima.
(function () {
  'use strict';
  var indice = document.getElementById('indice');
  if (!indice) return;
  var larga = window.matchMedia('(min-width: 1000px)');
  if (indice.tagName === 'DETAILS') {
    if (larga.matches) indice.open = true;
    // girou o aparelho ou mudou o tamanho da janela: aberto na lateral em tela larga, fechado no celular
    var acompanhar = function () { if (indice.open !== larga.matches) indice.open = larga.matches; };
    if (larga.addEventListener) larga.addEventListener('change', acompanhar); else if (larga.addListener) larga.addListener(acompanhar);
  }

  // 4. (P26) O indice marca a parte que esta sendo lida: o ultimo titulo que ja passou do alto da tela. So troca o atributo quando muda.
  var links = [].slice.call(indice.querySelectorAll('a[href^="#"]'));
  var partes = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var marcado = null;
  function marcarParte() {
    var agora = null;
    for (var i = 0; i < partes.length; i++) { if (partes[i] && partes[i].getBoundingClientRect().top < 140) agora = links[i]; }
    if (agora === marcado) return;
    if (marcado) marcado.removeAttribute('aria-current');
    if (agora) agora.setAttribute('aria-current', 'true');
    marcado = agora;
    // (M15, teste do modo claro) quando o indice rola por dentro (lateral em janela baixa), a parte marcada vem para a vista. So mexe na rolagem do proprio indice.
    if (agora && indice.scrollHeight > indice.clientHeight + 1) {
      var caixa = indice.getBoundingClientRect(), item = agora.getBoundingClientRect();
      if (item.top < caixa.top + 48) indice.scrollTop += item.top - caixa.top - 48; // 48 px: o titulo "Neste texto"
      else if (item.bottom > caixa.bottom - 8) indice.scrollTop += item.bottom - caixa.bottom + 8;
    }
  }
  if (partes.length) { window.addEventListener('scroll', marcarParte, { passive: true }); marcarParte(); }

  var volta = document.querySelector('.volta-indice');
  if (!volta) return;
  var fim = document.querySelector('.art-pe') || document.querySelector('.art-grade .links') || document.querySelector('.art-fim');
  var subindo = false, ultimo = window.scrollY;
  function acertar() {
    var passou = indice.getBoundingClientRect().bottom < 0; // o indice saiu da tela por cima (no alto da pagina, antes de chegar nele, nao conta)
    var noFim = fim && fim.getBoundingClientRect().top < window.innerHeight;
    esconder(!(passou && subindo && !noFim));
  }
  // so grava quando muda: regravar o mesmo valor a cada rolagem acordava o fileira.js, que vigia "hidden" na pagina inteira
  function esconder(sim) { if (volta.hidden !== sim) volta.hidden = sim; }
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    if (Math.abs(y - ultimo) < 12) return;
    subindo = y < ultimo;
    ultimo = y;
    acertar();
  }, { passive: true });
  volta.addEventListener('click', function (ev) {
    ev.preventDefault();
    if (indice.tagName === 'DETAILS') indice.open = true; // abre antes de rolar: a lista nao "cresce para cima" depois
    esconder(true);
    subindo = false;
    indice.scrollIntoView({ block: 'start' });
    var alvo = indice.querySelector('summary, a');
    if (alvo && alvo.focus) alvo.focus({ preventScroll: true });
  });
})();
