// Ajustes pequenos, em todas as paginas; sem JavaScript a pagina continua inteira.
// 1. Capa do YouTube: o HTML pede a capa grande (maxresdefault) onde a foto aparece grande. Video que nao tem essa capa devolve
//    um quadro cinza de 120 x 90: ai a imagem volta para a capa de 480 px (src), que todo video tem.
// 2. Texto de exemplo dos campos de busca: em tela estreita entra o curto (data-curto), que cabe no campo.
(function () {
  'use strict';
  function reserva(img) {
    if (!img.hasAttribute('data-reserva') || !img.hasAttribute('srcset')) return;
    img.removeAttribute('srcset');
    img.removeAttribute('sizes');
  }
  function conferir(img) {
    if (!img.hasAttribute || !img.hasAttribute('data-reserva') || !img.complete) return;
    var grande = (img.currentSrc || '').indexOf('maxresdefault') >= 0;
    // quebrada, ou o quadro cinza (4:3) no lugar da capa grande (16:9)
    if (img.naturalWidth === 0 || (grande && img.naturalWidth / img.naturalHeight < 1.5)) reserva(img);
  }
  document.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') conferir(e.target); }, true);
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') reserva(e.target); }, true);
  document.querySelectorAll('img[data-reserva]').forEach(conferir);

  // 3. (M32) Link direto para um pedaco da pagina (#fontes, #video, #veredito, #gta-6): o navegador desce antes de as imagens e as letras chegarem; quando elas
  //    chegam, a pagina cresce em cima e o lugar se perde. Com a pagina carregada, desce de novo ate o alvo, de uma vez (se a pessoa ainda nao rolou).
  function irAoAlvo() {
    var id = decodeURIComponent((window.location.hash || '').slice(1));
    var alvo = id && /^[\w-]+$/.test(id) ? document.getElementById(id) : null;
    if (!alvo) return;
    var topo = alvo.getBoundingClientRect().top;
    if (topo > -4 && topo < 80) return; // ja esta no lugar
    alvo.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  if (window.location.hash) {
    var rolou = false;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { window.addEventListener(t, function () { rolou = true; }, { passive: true, once: true }); });
    var depois = function () { if (!rolou) irAoAlvo(); };
    if (document.readyState === 'complete') setTimeout(depois, 0); else window.addEventListener('load', function () { setTimeout(depois, 0); });
  }

  // 4. (M1) Lista de lancamentos: cada foto diz a propria proporcao ao CSS, que limita a altura da foto quadrada ou em pe sem tirar o espaco reservado dela.
  document.querySelectorAll('.jogo .art-foto img[width][height]').forEach(function (img) {
    var w = parseInt(img.getAttribute('width'), 10), h = parseInt(img.getAttribute('height'), 10);
    if (w > 0 && h > 0) { img.style.setProperty('--prop', (w / h).toFixed(4)); img.classList.add('foto-medida'); }
  });

  var estreita = window.matchMedia('(max-width: 520px)');
  function exemplos() {
    document.querySelectorAll('input[data-curto]').forEach(function (campo) {
      if (!campo.hasAttribute('data-longo')) campo.setAttribute('data-longo', campo.getAttribute('placeholder') || '');
      campo.setAttribute('placeholder', campo.getAttribute(estreita.matches ? 'data-curto' : 'data-longo'));
    });
  }
  exemplos();
  if (estreita.addEventListener) estreita.addEventListener('change', exemplos);
})();
