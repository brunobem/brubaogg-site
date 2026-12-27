// A planta de um mapa (feita pelo planta.py) ganha: arrastar, aproximar (botao, roda, dois dedos, teclado) e o cartao do pino com o "peguei".
// Tem de vir depois do comum/mapa.js. Sem este arquivo a planta continua funcionando: sala, lista, filtro, andar e cadeado.
// Dois jeitos: corredor (o trem: todos os andares juntos, gira no celular) e predio (um andar por vez, nunca gira, abre na sala escolhida).
(function () {
  const raiz = document.querySelector('.tm');
  if (!raiz) return;
  const { salas, mapa, jogo } = JSON.parse(document.getElementById('dados').textContent);
  const CHAVE = 'wiki-' + jogo + '-' + mapa; // a mesma memoria do mapa.js
  const painel = document.getElementById('painel');
  const corpo = raiz.querySelector('.tm-corpo'), janela = raiz.querySelector('.tm-janela'), folha = raiz.querySelector('.tm-folha');
  const pinos = [...raiz.querySelectorAll('.tm-pino')];
  const emPe = matchMedia('(max-width: 820px)');
  const predio = raiz.classList.contains('predio');
  const andares = [...raiz.querySelectorAll('[name="tm-andar"]')];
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
  const desenhoDa = nome => [...raiz.querySelectorAll('.w-sala')].find(x => x.dataset.sala === nome);
  const verAndar = id => { // liga o andar, se ele ainda nao esta na tela
    const agora = andares.find(r => r.checked);
    if (agora && agora.value !== 'todos' && agora.value !== id) andares.find(r => r.value === id).checked = true;
  };
  function centrar(alvo) {
    const j = janela.getBoundingClientRect(), a = alvo.getBoundingClientRect();
    janela.scrollLeft += a.left + a.width / 2 - j.left - janela.clientWidth / 2;
    janela.scrollTop += a.top + a.height / 2 - j.top - janela.clientHeight / 2;
  }
  function abrirSala(nome) { // escolhe a sala no mapa.js sem pular para a lista
    const g = desenhoDa(nome);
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
    const partes = [el('h3', '', 'Trancado'), el('p', '', texto)];
    if (deQuem[id]) partes.push(botao('Mostrar onde está', '', () => irAte(id))); // a chave pode ser de outra area
    cartao.dataset.item = '';
    por(g, partes, texto);
  }
  function irAte(id) {
    const p = pinos.find(x => x.dataset.item === id), and = p.closest('.tm-andar');
    const filtro = document.querySelector('.w-filtro[data-g="' + p.dataset.g + '"][aria-pressed="false"]');
    if (filtro) filtro.click();
    verAndar(and.dataset.andar);
    fechar();
    centrar(p);
    abrirPino(p);
    descobrir(p);
    if (document.fonts) document.fonts.ready.then(() => { if (dono === p) descobrir(p); }); // a letra chega depois e o cartao cresce
    p.focus({ preventScroll: true });
  }
  function descobrir(p) {
    lugar();
    const a = p.getBoundingClientRect(), c = cartao.getBoundingClientRect();
    if (a.bottom > c.top && a.top < c.bottom) { // sem espaco em cima nem embaixo, o cartao cobre o pino: o pino sobe e o cartao fica embaixo
      const alto = janela.getBoundingClientRect().top, sobe = a.top - alto - 44;
      const cabe = sobe <= janela.scrollHeight - janela.clientHeight - janela.scrollTop; // no fim do desenho nao da para subir: o pino desce e o cartao fica em cima
      janela.scrollTop += cabe ? sobe : a.bottom - alto - janela.clientHeight + 8;
      lugar();
    }
  }
  pinos.forEach(p => {
    p.setAttribute('role', 'button');
    p.setAttribute('tabindex', '0');
    p.addEventListener('click', () => abrirPino(p));
  });
  const portas = [...raiz.querySelectorAll('.tm-porta')];
  portas.forEach(g => { g.setAttribute('role', 'button'); g.addEventListener('click', () => abrirPorta(g)); });
  raiz.querySelectorAll('.tm-vai').forEach(g => { // escada, elevador ou buraco: leva ao outro andar
    const vai = () => { fechar(); verAndar(g.dataset.vai); abrirSala(g.dataset.para); centrar(desenhoDa(g.dataset.para)); };
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', '0');
    g.addEventListener('click', vai);
    g.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      vai();
      desenhoDa(g.dataset.para).focus({ preventScroll: true }); // a escada sumiu com o andar dela
    });
  });
  pinos.concat(portas).forEach(g => g.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    g.classList.contains('tm-pino') ? abrirPino(g) : abrirPorta(g);
    (cartao.querySelector('input') || cartao.querySelector('.tm-botao:not(.tm-fecha)') || cartao.querySelector('.tm-fecha')).focus({ preventScroll: true });
  }));
  raiz.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(true); });
  raiz.addEventListener('click', e => { if (e.isTrusted && !e.composedPath().includes(cartao) && !e.target.closest('.tm-pino, .tm-porta')) fechar(); });
  janela.addEventListener('scroll', lugar, { passive: true });
  addEventListener('resize', lugar);

  // ---------- aproximar ----------
  let z = 1;
  raiz.style.setProperty('--z', 1);
  const MAX = 5;
  const papel = raiz.querySelector('.tm-planta svg').viewBox.baseVal;
  // predio: quantos pontos da tela por medida do desenho. Inteiro na janela; no comeco, nunca menor do que da para ler
  const escala = () => folha.offsetWidth / z / papel.width;
  const cabe = () => Math.min(janela.clientWidth / papel.width, (janela.clientHeight - 44) / papel.height);
  const comeco = () => predio ? Math.min(1.15, Math.max(cabe(), emPe.matches ? 1 : .62)) / escala() : 1;
  const inteiro = () => predio ? Math.min(cabe(), 1.6) / escala() : emPe.matches ? Math.max(.12, Math.min(1, janela.clientHeight / (folha.offsetHeight / z))) : 1;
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
    if (e.target.closest('.tm-pino, .tm-porta, .tm-vai')) return;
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
    if (predio) { // os andares ficam um em cima do outro: a vista so anda se nao sobrou sala nela
      const longe = r => Math.hypot((r.left + r.right - j.left - j.right) / 2, (r.top + r.bottom - j.top - j.bottom) / 2);
      s.sort((a, b) => longe(a) - longe(b));
      let alvo = s[0];
      if (emPe.matches) { // no celular a janela e pequena: nao basta uma ponta de sala, a maior a vista tem de encher um terco
        const terco = j.width * j.height / 3;
        const cobre = (r, dx, dy) => Math.max(0, Math.min(r.right - dx, j.right) - Math.max(r.left - dx, j.left)) * Math.max(0, Math.min(r.bottom - dy, j.bottom) - Math.max(r.top - dy, j.top));
        if (Math.max(...s.map(r => cobre(r, 0, 0))) >= terco) return;
        const cheio = a => s.reduce((t, r) => t + cobre(r, (a.left + a.right - j.left - j.right) / 2, (a.top + a.bottom - j.top - j.bottom) / 2), 0); // com a sala no meio, quanto a vista mostra de sala
        alvo = s.find(a => cheio(a) >= terco) || s.reduce((a, b) => cheio(b) > cheio(a) ? b : a);
      } else if (s.some(r => r.right > j.left + 60 && r.left < j.right - 60 && r.bottom > j.top + 60 && r.top < j.bottom - 60)) return;
      return centrar({ getBoundingClientRect: () => alvo });
    }
    if (emPe.matches) janela.scrollTop += Math.min(...s.map(r => r.top)) - j.top - 44;
    else janela.scrollLeft += Math.min(...s.map(r => r.left)) - j.left - 20;
  }
  andares.forEach(r => r.addEventListener('change', () => { fechar(); primeiraSala(); }));
  document.querySelectorAll('.w-filtro').forEach(b => b.addEventListener('click', () => { if (dono && dono.dataset.g === b.dataset.g) fechar(); }));
  if (emPe.matches && !predio) (raiz.querySelector('[name="tm-andar"][value="1F"]') || andares[1]).checked = true; // no celular, um andar por vez
  function mostrarSala(sala) {
    const g = desenhoDa(sala);
    verAndar(g.closest('.tm-andar').dataset.andar);
    centrar(g);
  }
  // veio da pagina de um item (mapa-trem#sala=...&item=...): mostra o andar, centra e abre o pino
  function doEndereco() {
    const p = new URLSearchParams(location.hash.slice(1)), nome = p.get('sala'), item = p.get('item');
    const sala = nome && Object.keys(salas).find(k => salas[k].slug === nome || k === nome);
    if (!sala) return;
    if (item && pinos.some(x => x.dataset.item === item)) return irAte(item);
    mostrarSala(sala);
  }
  addEventListener('hashchange', () => setTimeout(doEndereco));
  function comecar() { // predio: tamanho que da para ler, com a sala escolhida no meio
    z = 1;
    raiz.style.setProperty('--z', 1);
    fechar();
    if (!predio) return;
    zoom(comeco());
    mostrarSala(salaAberta());
  }
  emPe.addEventListener('change', comecar);
  pintar();
  if (predio) comecar();
  doEndereco();
})();
