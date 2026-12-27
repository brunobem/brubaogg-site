// Os mapas da wiki, iguais para todo jogo. O que a pessoa marcou fica so no navegador dela (localStorage).
// A sala pode ser um <button class="w-sala" data-sala="..."> ou um <g class="w-sala" data-sala="..."> de um desenho em SVG.
(function () {
  const { salas, inicial, mapa, jogo, vazio } = JSON.parse(document.getElementById('dados').textContent);
  const ico = JSON.parse(document.getElementById('icones').textContent);
  const painel = document.getElementById('painel');
  const botoes = [...document.querySelectorAll('.w-sala')];
  const CHAVE = 'wiki-' + jogo + '-' + mapa;
  let feitos = new Set();
  try { feitos = new Set(JSON.parse(localStorage.getItem(CHAVE) || '[]')); } catch (e) {}
  const ligados = new Set(Object.keys(ico));
  let atual = inicial, marcado = '';

  // mapa-trem#sala=bar&item=t22 abre a sala e destaca o item
  function doEndereco() {
    const p = new URLSearchParams(location.hash.slice(1)), nome = p.get('sala');
    const s = nome && Object.keys(salas).find(k => salas[k].slug === nome || k === nome);
    if (!s) return false;
    atual = s;
    marcado = p.get('item') || '';
    return true;
  }
  const pedida = doEndereco();

  const el = (tag, classe, texto) => {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texto) n.textContent = texto;
    return n;
  };

  function progresso() {
    const feito = document.getElementById('feito');
    if (feito) {
      const ids = new Set(Object.values(salas).flatMap(s => s.itens.map(i => i.id)));
      const n = [...feitos].filter(i => ids.has(i)).length; // marca antiga de item que saiu do mapa nao conta
      feito.textContent = n;
      document.getElementById('barra').value = n;
    }
    botoes.forEach(b => {
      const itens = salas[b.dataset.sala].itens;
      b.classList.toggle('vazia', !itens.length);
      b.classList.toggle('completa', itens.length > 0 && itens.every(i => feitos.has(i.id)));
    });
  }

  function mostrar() {
    const s = salas[atual];
    botoes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sala === atual)));
    painel.replaceChildren();
    const corpo = el('div', 'w-painel-corpo');
    corpo.append(el('h2', '', s.nome));
    const sob = [s.original, s.andarNome].filter(Boolean).join(' · ');
    if (sob) corpo.append(el('p', 'w-original', sob));
    const itens = s.itens.filter(i => ligados.has(i.grupo));
    if (itens.length) {
      const ul = el('ul', 'w-itens');
      itens.forEach(i => {
        const li = el('li'), rot = el('label'), cx = el('input');
        cx.type = 'checkbox';
        cx.checked = feitos.has(i.id);
        cx.addEventListener('change', () => {
          cx.checked ? feitos.add(i.id) : feitos.delete(i.id);
          try { localStorage.setItem(CHAVE, JSON.stringify([...feitos])); } catch (e) {}
          progresso();
        });
        const marca = el('span', 'w-item-ico');
        marca.innerHTML = ico[i.grupo]; // icone fixo do proprio molde
        const txt = el('span', 'w-item-txt');
        txt.append(el('b', '', i.nome + (i.qtd ? ' (' + i.qtd + ')' : '')));
        if (i.original) {
          const orig = el('i', '', i.original);
          orig.lang = 'en';
          txt.append(orig);
        }
        if (i.onde) txt.append(el('span', '', i.onde));
        rot.append(cx, marca, txt);
        li.append(rot);
        if (i.url) { // a pagina do item, quando ele tem uma
          const a = el('a', 'w-item-ir', 'Ver');
          a.href = i.url;
          a.setAttribute('aria-label', 'Ver a página: ' + i.nome);
          li.classList.add('com-pagina');
          li.append(a);
        }
        if (i.id === marcado) li.classList.add('marcado');
        ul.append(li);
      });
      corpo.append(ul);
    } else if (s.sem_dados) {
      corpo.append(el('p', 'w-vazio', s.inimigos.length ? 'Os itens daqui ainda não foram levantados.' : 'Esta sala ainda não foi levantada.'));
    } else {
      corpo.append(el('p', 'w-vazio', s.itens.length ? 'Os itens desta sala estão escondidos pelo filtro.' : vazio));
    }
    if (s.inimigos.length && ligados.has('inimigo')) {
      corpo.append(el('h3', '', 'Inimigos'));
      const ul = el('ul', 'w-inimigos');
      s.inimigos.forEach(i => {
        const li = el('li');
        if (i.url) {
          const a = el('a', 'w-lig', i.nome), b = el('b');
          a.href = i.url;
          b.append(a);
          li.append(b);
        } else li.append(el('b', '', i.nome));
        if (i.quando) li.append(el('span', '', i.quando));
        ul.append(li);
      });
      corpo.append(ul);
    }
    if (s.foto) {
      const img = el('img', 'w-painel-foto');
      img.src = /^(https?:|\/)/.test(s.foto) ? s.foto : 'img/' + s.foto;
      img.alt = s.alt;
      painel.append(img);
    }
    painel.append(corpo);
  }

  function escolher(b) {
    if (atual !== b.dataset.sala) marcado = '';
    atual = b.dataset.sala;
    mostrar();
    if (matchMedia('(max-width: 820px)').matches) painel.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  botoes.forEach(b => {
    b.addEventListener('click', () => escolher(b));
    if (b.tagName.toLowerCase() === 'button') return;
    b.setAttribute('role', 'button');
    b.setAttribute('tabindex', '0');
    if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', salas[b.dataset.sala].nome);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(b); } });
  });
  document.querySelectorAll('.w-filtro').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.g, liga = !ligados.has(g);
    liga ? ligados.add(g) : ligados.delete(g);
    b.setAttribute('aria-pressed', String(liga));
    document.querySelectorAll('.w-marca[data-g="' + g + '"]').forEach(m => { m.hidden = !liga; });
    mostrar();
  }));
  const zerar = document.getElementById('zerar');
  if (zerar) zerar.addEventListener('click', e => {
    if (!feitos.size) return;
    if (!confirm('Apagar todas as marcas deste mapa? Não dá para desfazer.')) return e.stopImmediatePropagation(); // o planta.js escuta o mesmo botao
    feitos.clear();
    try { localStorage.removeItem(CHAVE); } catch (e) {}
    progresso();
    mostrar();
  });
  progresso();
  mostrar();
  // desenho mais largo que a tela: comeca na sala que esta aberta
  const quadro = document.querySelector('.w-desenho'), aberta = botoes.find(b => b.dataset.sala === atual);
  if (quadro && aberta && quadro.scrollWidth > quadro.clientWidth + 4) {
    const q = quadro.getBoundingClientRect(), s = aberta.getBoundingClientRect();
    quadro.scrollLeft += s.left + s.width / 2 - q.left - q.width / 2;
  }
  const mostrarPedida = () => (document.querySelector('.w-desenho, .w-trem') || painel).scrollIntoView({ block: 'start', behavior: 'instant' });
  if (pedida) requestAnimationFrame(mostrarPedida);
  addEventListener('hashchange', () => { if (doEndereco()) { mostrar(); mostrarPedida(); } });
})();
