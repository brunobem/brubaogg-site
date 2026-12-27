// A planta do trem ganha: arrastar, aproximar (botao, roda, dois dedos, teclado) e o cartao do pino com o "peguei".
// Tem de vir depois do comum/mapa.js. Sem este arquivo a planta continua funcionando: sala, lista, filtro, andar e cadeado.
(function () {
  const raiz = document.querySelector('.tm');
  if (!raiz) return;
  const { salas, mapa, jogo } = JSON.parse(document.getElementById('dados').textContent);
  const CHAVE = 'wiki-' + jogo + '-' + mapa; // a mesma memoria do mapa.js
  const painel = document.getElementById('painel');
  const corpo = raiz.querySelector('.tm-corpo'), janela = raiz.querySelector('.tm-janela'), folha = raiz.querySelector('.tm-folha');
  const pinos = [...raiz.querySelectorAll('.tm-pino')];
  const emPe = matchMedia('(max-width: 820px)');
  const deQuem = {}; // item -> sala
  Object.entries(salas).forEach(([s, x]) => x.itens.forEach(i => { deQuem[i.id] = { sala: s, item: i }; }));
  let feitos = new Set();
  try { feitos = new Set(JSON.parse(localStorage.getItem(CHAVE) || '[]')); } catch (e) {}

  const el = (tag, classe, texto) => {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texto) n.textContent = texto;
    return n;
  };
  const botao = (texto, rotulo, faz) => {
    const b = el('button', 'tm-botao', texto);
    b.type = 'button';
    if (rotulo) b.setAttribute('aria-label', rotulo);
    b.addEventListener('click', faz);
    return b;
  };
  raiz.classList.add('vivo');

  // ---------- o que ja pegou ----------
  function pintar() {
    pinos.forEach(p => p.classList.toggle('peguei', feitos.has(p.dataset.item)));
    const cx = cartao.querySelector('input');
    if (cx && !cartao.hidden) cx.checked = feitos.has(cartao.dataset.item);
  }
  const visiveis = sala => salas[sala].itens.filter(i => {
    const f = document.querySelector('.w-filtro[data-g="' + i.grupo + '"]');
    return !f || f.getAttribute('aria-pressed') !== 'false';
  });
  const salaAberta = () => {
    const g = raiz.querySelector('.w-sala[aria-pressed="true"]');
    return g && g.dataset.sala;
  };
  function abrirSala(nome) { // escolhe a sala no mapa.js sem pular para a lista
    const g = [...raiz.querySelectorAll('.w-sala')].find(x => x.dataset.sala === nome);
    painel.scrollIntoView = () => {};
    g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    delete painel.scrollIntoView;
  }
  function marcar(id, sim) { // quem guarda e o mapa.js: aqui so se clica na caixa da lista
    const { sala } = deQuem[id];
    if (salaAberta() !== sala) abrirSala(sala);
    const cx = painel.querySelectorAll('.w-itens input')[visiveis(sala).findIndex(i => i.id === id)];
    if (cx && cx.checked !== sim) cx.click();
  }
  painel.addEventListener('change', e => {
    const n = [...painel.querySelectorAll('.w-itens input')].indexOf(e.target), sala = salaAberta();
    const i = n >= 0 && sala && visiveis(sala)[n];
    if (!i) return;
    e.target.checked ? feitos.add(i.id) : feitos.delete(i.id);
    pintar();
  });
  const zerar = document.getElementById('zerar');
  if (zerar) zerar.addEventListener('click', () => { feitos.clear(); pintar(); });

  // ---------- o cartao ----------
  const cartao = el('div', 'tm-cartao');
  cartao.hidden = true;
  cartao.setAttribute('role', 'dialog');
  corpo.append(cartao);
  let dono = null;

  function fechar(volta) {
    if (cartao.hidden) return;
    cartao.hidden = true;
    if (dono) {
      dono.classList.remove('aberto');
      if (volta) dono.focus({ preventScroll: true });
    }
    dono = null;
  }
  function por(alvo, partes, titulo) {
    fechar();
    dono = alvo;
    alvo.classList.add('aberto');
    cartao.setAttribute('aria-label', titulo);
    const x = botao('\u00d7', 'Fechar', () => fechar(true));
    x.classList.add('tm-fecha');
    cartao.replaceChildren(x, ...partes);
    cartao.hidden = false;
    lugar();
  }
  function lugar() {
    if (cartao.hidden) return;
    const c = corpo.getBoundingClientRect(), a = dono.getBoundingClientRect();
    const w = cartao.offsetWidth, h = cartao.offsetHeight;
    const x = a.left - c.left + a.width / 2 - w / 2;
    let y = a.bottom - c.top + 10;
    if (y + h > corpo.clientHeight - 8) y = a.top - c.top - h - 10;
    cartao.style.left = Math.max(10, Math.min(x, corpo.clientWidth - w - 10)) + 'px';
    cartao.style.top = Math.max(8, Math.min(y, corpo.clientHeight - h - 8)) + 'px';
  }
  function abrirPino(p) {
    const id = p.dataset.item, { sala, item } = deQuem[id], s = salas[sala];
    const nome = item.nome + (item.qtd ? ' (' + item.qtd + ')' : '');
    const partes = [el('h3', '', nome), el('p', '', s.nome + ', ' + s.andarNome)];
    if (item.onde) partes.push(el('p', '', item.onde));
    if (p.classList.contains('aprox')) partes.push(el('p', 'tm-perto', 'Posição aproximada no desenho.'));
    const rot = el('label'), cx = el('input');
    cx.type = 'checkbox';
    cx.checked = feitos.has(id);
    cx.addEventListener('change', () => { cartao.dataset.item = id; marcar(id, cx.checked); });
    rot.append(cx, el('span', '', 'Peguei'));
    partes.push(rot);
    if (item.url) {
      const a = el('a', 'tm-botao', 'Ver a página do item');
      a.href = item.url;
      partes.push(a);
    }
    cartao.dataset.item = id;
    abrirSala(sala);
    por(p, partes, nome);
  }
  function abrirPorta(g) {
    const id = g.dataset.chave, texto = g.getAttribute('aria-label');
    cartao.dataset.item = '';
    por(g, [el('h3', '', 'Trancado'), el('p', '', texto), botao('Mostrar onde está', '', () => irAte(id))], texto);
  }
  function irAte(id) {
    const p = pinos.find(x => x.dataset.item === id), and = p.closest('.tm-andar');
    const filtro = document.querySelector('.w-filtro[data-g="' + p.dataset.g + '"][aria-pressed="false"]');
    if (filtro) filtro.click();
    const radio = [...raiz.querySelectorAll('[name="tm-andar"]')];
    const agora = radio.find(r => r.checked).value;
    if (agora !== 'todos' && agora !== and.dataset.andar) radio.find(r => r.value === and.dataset.andar).checked = true;
    fechar();
    const j = janela.getBoundingClientRect(), a = p.getBoundingClientRect();
    janela.scrollLeft += a.left + a.width / 2 - j.left - janela.clientWidth / 2;
    janela.scrollTop += a.top + a.height / 2 - j.top - janela.clientHeight / 2;
    abrirPino(p);
    p.focus({ preventScroll: true });
  }
  pinos.forEach(p => {
    p.setAttribute('role', 'button');
    p.setAttribute('tabindex', '0');
    p.addEventListener('click', () => abrirPino(p));
  });
  const portas = [...raiz.querySelectorAll('.tm-porta')];
  portas.forEach(g => { g.setAttribute('role', 'button'); g.addEventListener('click', () => abrirPorta(g)); });
  pinos.concat(portas).forEach(g => g.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    g.classList.contains('tm-pino') ? abrirPino(g) : abrirPorta(g);
    (cartao.querySelector('input') || cartao.querySelector('.tm-botao:not(.tm-fecha)')).focus({ preventScroll: true });
  }));
  raiz.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(true); });
  raiz.addEventListener('click', e => { if (e.isTrusted && !e.composedPath().includes(cartao) && !e.target.closest('.tm-pino, .tm-porta')) fechar(); });
  janela.addEventListener('scroll', lugar, { passive: true });
  addEventListener('resize', lugar);

  // ---------- aproximar ----------
  let z = 1;
  raiz.style.setProperty('--z', 1);
  const MAX = 5;
  const inteiro = () => emPe.matches ? Math.max(.12, Math.min(1, janela.clientHeight / (folha.offsetHeight / z))) : 1;
  function zoom(novo, px, py) { // px, py: o ponto da janela que nao pode sair do lugar
    novo = Math.max(inteiro(), Math.min(MAX, novo));
    if (novo === z) return;
    if (px === undefined) { px = janela.clientWidth / 2; py = janela.clientHeight / 2; }
    const antes = folha.getBoundingClientRect(), j = janela.getBoundingClientRect();
    const fx = (j.left + px - antes.left) / antes.width, fy = (j.top + py - antes.top) / antes.height;
    z = novo;
    raiz.style.setProperty('--z', z);
    const depois = folha.getBoundingClientRect();
    janela.scrollLeft += depois.left + fx * depois.width - j.left - px;
    janela.scrollTop += depois.top + fy * depois.height - j.top - py;
    lugar();
  }
  const lupa = el('div', 'tm-lupa');
  lupa.append(botao('\u2212', 'Afastar', () => zoom(z / 1.4)), botao('+', 'Aproximar', () => zoom(z * 1.4)), botao('Ver inteiro', '', () => zoom(inteiro())));
  raiz.querySelector('.tm-barra').append(lupa);

  janela.addEventListener('wheel', e => { // a roda so aproxima com Ctrl ou depois de clicar no mapa: a pagina nao fica presa
    if (!e.ctrlKey && !janela.contains(document.activeElement)) return;
    e.preventDefault();
    const j = janela.getBoundingClientRect();
    zoom(z * Math.exp(-e.deltaY * .0015), e.clientX - j.left, e.clientY - j.top);
  }, { passive: false });
  janela.addEventListener('dblclick', e => {
    if (e.target.closest('.tm-pino, .tm-porta')) return;
    const j = janela.getBoundingClientRect();
    zoom(z * 1.6, e.clientX - j.left, e.clientY - j.top);
  });
  janela.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zoom(z * 1.4);
    else if (e.key === '-') zoom(z / 1.4);
    else if (e.key === '0') zoom(inteiro());
    else return;
    e.preventDefault();
  });

  // dois dedos; com um dedo, a propria janela rola
  let pinca = null;
  const dedos = t => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  janela.addEventListener('touchstart', e => { pinca = e.touches.length === 2 ? Object.assign(dedos(e.touches), { z }) : null; }, { passive: true });
  janela.addEventListener('touchmove', e => {
    if (!pinca || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    const n = dedos(e.touches), j = janela.getBoundingClientRect();
    zoom(pinca.z * n.d / pinca.d, n.x - j.left, n.y - j.top);
  }, { passive: false });
  janela.addEventListener('touchend', () => { pinca = null; }, { passive: true });

  // arrastar com o mouse
  let pega = null, arrastou = false;
  janela.addEventListener('pointerdown', e => {
    arrastou = false;
    if (e.pointerType === 'mouse' && e.button === 0) pega = { x: e.clientX, y: e.clientY, l: janela.scrollLeft, t: janela.scrollTop };
  });
  janela.addEventListener('pointermove', e => {
    if (!pega) return;
    const dx = e.clientX - pega.x, dy = e.clientY - pega.y;
    if (!arrastou && Math.hypot(dx, dy) < 6) return;
    if (!arrastou) {
      arrastou = true;
      janela.setPointerCapture(e.pointerId);
      janela.classList.add('arrasta');
    }
    janela.scrollLeft = pega.l - dx;
    janela.scrollTop = pega.t - dy;
  });
  const solta = () => { pega = null; janela.classList.remove('arrasta'); };
  janela.addEventListener('pointerup', solta);
  janela.addEventListener('pointercancel', solta);
  janela.addEventListener('click', e => { // o fim de um arrasto nao e um toque na sala
    if (!arrastou || !e.isTrusted) return;
    arrastou = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  // ---------- andar ----------
  function primeiraSala() { // no 2o andar e no teto, a frente do trem e vazia
    const s = [...raiz.querySelectorAll('.w-sala')].map(x => x.getBoundingClientRect()).filter(r => r.width);
    if (!s.length) return;
    const j = janela.getBoundingClientRect();
    if (emPe.matches) janela.scrollTop += Math.min(...s.map(r => r.top)) - j.top - 44;
    else janela.scrollLeft += Math.min(...s.map(r => r.left)) - j.left - 20;
  }
  raiz.querySelectorAll('[name="tm-andar"]').forEach(r => r.addEventListener('change', () => { fechar(); primeiraSala(); }));
  document.querySelectorAll('.w-filtro').forEach(b => b.addEventListener('click', () => { if (dono && dono.dataset.g === b.dataset.g) fechar(); }));
  if (emPe.matches) raiz.querySelector('[name="tm-andar"][value="1F"]').checked = true; // no celular, um andar por vez
  // veio da pagina de um item (mapa-trem#sala=...&item=...): mostra o andar, centra e abre o pino
  function doEndereco() {
    const p = new URLSearchParams(location.hash.slice(1)), nome = p.get('sala'), item = p.get('item');
    const sala = nome && Object.keys(salas).find(k => salas[k].slug === nome || k === nome);
    if (!sala) return;
    if (item && pinos.some(x => x.dataset.item === item)) return irAte(item);
    const g = [...raiz.querySelectorAll('.w-sala')].find(x => x.dataset.sala === sala), and = g.closest('.tm-andar').dataset.andar;
    const radio = [...raiz.querySelectorAll('[name="tm-andar"]')];
    if (!['todos', and].includes(radio.find(r => r.checked).value)) radio.find(r => r.value === and).checked = true;
    const j = janela.getBoundingClientRect(), a = g.getBoundingClientRect();
    janela.scrollLeft += a.left + a.width / 2 - j.left - janela.clientWidth / 2;
    janela.scrollTop += a.top + a.height / 2 - j.top - janela.clientHeight / 2;
  }
  addEventListener('hashchange', () => setTimeout(doEndereco));
  emPe.addEventListener('change', () => { z = 1; raiz.style.setProperty('--z', 1); fechar(); });
  pintar();
  doEndereco();
})();
