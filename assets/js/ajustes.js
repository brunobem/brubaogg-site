// Dois ajustes pequenos, em todas as paginas; sem JavaScript a pagina continua inteira.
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
