/* Mini-busca de cada secao (Noticias, Reviews, Lancamentos e Wiki): um campo de busca acima da lista e, em Reviews (plataforma) e na Wiki (jogo), um menu lateral.
 *  - O campo e o menu vem prontos do gerador, escondidos (hidden); este arquivo os mostra e faz o resto. A lista de sempre fica no HTML, visivel: sem JavaScript segue
 *    como esta, e com JavaScript so some enquanto ha busca ou item de menu ativo.
 *  - Os cartoes filtrados vem de assets/data/secao/<secao>.json, baixado uma vez, so quando a pessoa usa a busca (ou abre a pagina com a busca na URL).
 *  - O menu escolhe um item de cada vez (clicar de novo, ou em "Todos", volta); item e texto juntos valem "e". O texto digitado precisa ter TODAS as palavras no
 *    titulo, no resumo, nas tags ou no assunto da materia (sem acento, sem diferenca de maiuscula; "gta6" acha "GTA 6").
 *  - Na Wiki (data-paginas) a busca por texto acha tambem as PAGINAS de cada jogo (personagem, inimigo, item, mapa...): aparecem antes das materias, em dois
 *    blocos com titulo, na mesma ordem da busca de dentro do jogo (wiki/comum/busca.js). O indice delas so e baixado quando a pessoa toca no campo.
 *  - O estado fica na URL (?q=&pl=&jogo=&o=): o link da busca e compartilhavel. Sem busca nem item escolhido a URL fica limpa e a lista original volta.
 *  Todo texto entra na pagina por textContent/createTextNode (nunca innerHTML). Funcoes puras ficam em window.BrubaoSecao (testes). */
(function () {
  'use strict';

  const PASSO = 30;
  const MAX_Q = 100;
  const ESPERA_DIGITANDO = 180;

  /* ---------------- funcoes puras ---------------- */
  // sem acento, minusculo
  function norm(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  // texto comparavel: sem acento, sem pontuacao, espacos unicos ("gta-6" e "GTA 6" viram "gta 6")
  // a sigla vira uma palavra so ("S.T.A.R.S." = "stars"): sem isto, os pontos a partem em letras soltas
  function chave(s) {
    return norm(s).replace(/(^|[^a-z0-9])((?:[a-z]\.){2,}[a-z]?)(?![a-z0-9])/g, (m, antes, sigla) => antes + sigla.replace(/\./g, '')).replace(/[\s!-/:-@[-`{-~]+/g, ' ').trim();
  }
  const valorOk = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,59}$/.test(v);

  // estado <-> URL. `grupos` = os ids dos filtros da pagina (tag, mes, rec...). Valores de filtro sao so slugs; qualquer outra coisa na URL e ignorada.
  function lerEstado(search, grupos) {
    const p = new URLSearchParams(search);
    const e = { q: (p.get('q') || '').slice(0, MAX_Q), f: {}, o: p.get('o') === 'az' ? 'az' : 'recentes' };
    (grupos || []).forEach((g) => {
      const vs = (p.get(g) || '').split(',').filter(valorOk).slice(0, 20);
      if (vs.length) e.f[g] = vs;
    });
    return e;
  }
  function escreverEstado(e, grupos) {
    const p = new URLSearchParams();
    if (e.q.trim()) p.set('q', e.q.trim());
    (grupos || []).forEach((g) => { if (e.f[g] && e.f[g].length) p.set(g, e.f[g].join(',')); });
    if (e.o === 'az') p.set('o', 'az');
    const s = p.toString();
    return s ? '?' + s : '';
  }
  // 1 letra so nao e busca (como na busca do cabecalho): so conta o texto com 2 letras ou mais
  const textoValido = (q) => chave(q).length >= 2;
  const ativo = (e) => textoValido(e.q) || Object.keys(e.f).some((g) => e.f[g] && e.f[g].length) || e.o !== 'recentes';

  // o texto de uma materia para a busca, calculado uma vez: com espacos e sem espacos (o segundo e o que faz "gta6" achar "gta 6")
  function textoDoItem(it) {
    if (!it.$h) {
      // M13: a plataforma do review tambem e texto da busca ("ps5" digitado traz o mesmo que o botao PS5)
      const h = chave([it.t, it.r, it.b, it.f && it.f.pl ? it.f.pl.join(' ') : ''].join(' '));
      it.$h = { h: ' ' + h };
    }
    return it.$h;
  }
  function filtrar(itens, e) {
    const q = textoValido(e.q) ? chave(e.q) : '';
    const palavras = q ? q.split(' ') : [];
    // M12: a palavra digitada tem de ser o COMECO de uma palavra do texto ("ia" nao acha mais "noticia", "od" nao acha "episodio").
    // O texto digitado junto tambem vale, sempre a partir do comeco de uma palavra e podendo pular espacos: "gta6" acha "gta 6", "eldenring" acha "elden ring".
    const junto = q ? new RegExp(' ' + q.replace(/ /g, '').split('').map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(' ?')) : null;
    const grupos = Object.keys(e.f).filter((g) => e.f[g] && e.f[g].length);
    return itens.filter((it) => {
      if (palavras.length) {
        const x = textoDoItem(it);
        if (!palavras.every((w) => x.h.indexOf(' ' + w) >= 0) && !junto.test(x.h)) return false;
      }
      return grupos.every((g) => {
        const vs = (it.f && it.f[g]) || [];
        return e.f[g].some((v) => vs.indexOf(v) >= 0);
      });
    });
  }
  function ordenar(lista, o) {
    const l = lista.slice();
    if (o === 'az') l.sort((a, b) => chave(a.t).localeCompare(chave(b.t), 'pt-BR', { numeric: true }));
    else l.sort((a, b) => (a.dt < b.dt ? 1 : a.dt > b.dt ? -1 : 0));
    return l;
  }
  function fmtData(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  }
  // so caminhos do proprio site (letras, numeros, - _ . /, sem comecar por barra) e imagens https
  const caminhoSeguro = (u) => typeof u === 'string' && /^[\w-][\w\-./]*$/.test(u) && u.indexOf('..') < 0;
  const imagemSegura = (u) => typeof u === 'string' && (/^\/previa-imagens\/[\w\-./]+$/.test(u) /* so na previa deste PC (montar-site.mjs): imagem da wiki que ainda nao subiu */ || /^https:\/\/[\w.\-]+\/[\w\-./]+$/.test(u) || /^\/assets\/img\/(?:m\/[a-z0-9_-]+\/)?[\w\-.]+$/.test(u)); // https ou uma imagem do proprio site (capa da Wiki, imagem propria de uma materia em /assets/img/m/<id>/); nunca //outro-site

  // paginas da wiki: quanto menor a nota, melhor; -1 nao serve. Nome exato ou apelido, comeco do nome, palavra do nome, apelido (a ordem do wiki/comum/busca.js)
  const PESO_DO_TIPO = { Jogo: -1, Aba: -0.5, Personagem: 0, Chefe: 0, Inimigo: 0, Item: 0.1, Puzzle: 0.2, Detonado: 0.2, Mapa: 0, 'O jogo': 0.3, Sala: 0.4 };
  function notaDaPagina(i, q) {
    if (i.$s === undefined) { i.$s = chave(i.n); i.$a = (i.a || '').split(' | ').map(chave).filter(Boolean); }
    const palavras = q.split(' '), apelidos = i.$a.join(' | '), tudo = i.$s + ' | ' + apelidos;
    if (!palavras.every((p) => (' ' + tudo).indexOf(' ' + p) >= 0)) return -1; // cada palavra digitada e o COMECO de uma palavra do nome ou de um apelido ("ada" nao traz "Granada")
    if (i.$s === q || i.$a.indexOf(q) >= 0) return 0;
    if (i.$s.indexOf(q) === 0) return 1;
    if ((' ' + i.$s).indexOf(' ' + q) >= 0) return 2;
    if (palavras.every((p) => (' ' + i.$s).indexOf(' ' + p) >= 0)) return 3;
    if ((' ' + apelidos).indexOf(' ' + q) >= 0) return 4;
    return i.$s.indexOf(q) >= 0 ? 5 : 6;
  }
  // d = { jogos: [{ s, f, n }], itens: [{ n, t, u, a, j }] }. O menu vale: franquia (f) e jogo (s); "noticias" e franquia sem wiki nao trazem pagina nenhuma
  function filtrarPaginas(d, e) {
    if (!d || !textoValido(e.q)) return [];
    const q = chave(e.q), franquia = e.f.jogo && e.f.jogo[0], jogo = e.f.sub && e.f.sub[0];
    const peso = (i) => (PESO_DO_TIPO[i.t] === undefined ? 0.5 : PESO_DO_TIPO[i.t]);
    return d.itens.filter((i) => d.jogos[i.j] && (!franquia || d.jogos[i.j].f === franquia) && (!jogo || d.jogos[i.j].s === jogo))
      .map((i) => [notaDaPagina(i, q), i]).filter((x) => x[0] >= 0)
      .sort((a, b) => a[0] + peso(a[1]) - b[0] - peso(b[1]) || a[1].n.localeCompare(b[1].n, 'pt-BR') || a[1].j - b[1].j)
      .map((x) => x[1]);
  }
  // o cartao de biografia: quando TODAS as palavras digitadas sao comeco de uma palavra do nome ou de um apelido. Nome exato primeiro, depois quem esta em mais jogos
  const MAX_CARTOES = 4;
  function pessoasPara(d, e) {
    if (!d || !d.pessoas || !textoValido(e.q)) return [];
    const q = chave(e.q), palavras = q.split(' '), franquia = e.f.jogo && e.f.jogo[0], jogo = e.f.sub && e.f.sub[0];
    const nomes = (p) => [p.n].concat(p.a || []).map(chave);
    const casa = (n) => { const ws = n.split(' '); return palavras.every((t) => ws.some((w) => w.indexOf(t) === 0)); };
    const exato = (p) => nomes(p).indexOf(q) >= 0;
    return d.pessoas.filter((p) => nomes(p).some(casa) && p.g.some((g) => (!franquia || d.jogos[g[0]].f === franquia) && (!jogo || d.jogos[g[0]].s === jogo)))
      .sort((a, b) => exato(b) - exato(a) || b.g.length - a.g.length || a.n.localeCompare(b.n, 'pt-BR'))
      .slice(0, MAX_CARTOES);
  }
  // o que a busca da wiki mostra: os cartoes e, embaixo, as paginas que nao estao em nenhum botao deles
  function resultadosDaWiki(d, e) {
    const tudo = semRepetir(d, e, pessoasPara(d, e));
    if (tudo.pessoas.length || tudo.paginas.length) return tudo;
    // nada com o texto inteiro: parte dele pode ser o nome de um jogo ("nemesis re3"). Busca o resto so naquele jogo, e o cartao fica so com ele
    const x = separarJogo(d, e);
    if (!x) return tudo;
    const f = Object.assign({}, e.f, { sub: [d.jogos[x.j].s] }), noJogo = { q: x.resto, f: f, o: e.o };
    const pessoas = pessoasPara(d, noJogo).map((p) => {
      const g = p.g.filter((b) => b[0] === x.j);
      return Object.assign({}, p, { g: g, u: g[0][1], s: 0 });
    });
    return semRepetir(d, noJogo, pessoas);
  }
  // o nome (ou nome curto, do item "Jogo" do indice) de um jogo dentro do texto digitado: { j: o jogo, resto: o que sobra }
  function separarJogo(d, e) {
    if (!d || !textoValido(e.q)) return null;
    const texto = ' ' + chave(e.q) + ' ';
    const nomes = [].concat(...d.itens.filter((i) => i.t === 'Jogo').map((i) => [i.n].concat(i.a ? i.a.split(' | ') : []).map((n) => ({ n: ' ' + chave(n) + ' ', j: i.j }))))
      .sort((a, b) => b.n.length - a.n.length); // o mais comprido primeiro: "re 3 remake" antes de "re 3"
    const achado = nomes.filter((x) => texto.indexOf(x.n) >= 0)[0];
    if (!achado) return null;
    const resto = texto.replace(achado.n, ' ').trim();
    return textoValido(resto) ? { j: achado.j, resto: resto } : null;
  }
  function semRepetir(d, e, pessoas) {
    const ja = {};
    pessoas.forEach((p) => { ja[p.u] = true; p.g.forEach((g) => { ja[g[1]] = true; }); });
    return { pessoas: pessoas, paginas: filtrarPaginas(d, e).filter((i) => !ja[i.u]) };
  }
  // nada encontrado: os nomes da wiki parecidos com o digitado (erro de digitacao). `parecidos` e a funcao do busca.js
  function quisDizer(d, e, parecidos) {
    if (!d || !parecidos || !textoValido(e.q)) return [];
    const pessoas = d.pessoas || [];
    // as palavras soltas do nome de cada pessoa primeiro ("Rebecca", de "Rebecca Chambers"), depois os nomes inteiros e os apelidos
    const nomes = [].concat(...pessoas.map((p) => p.n.split(' ').filter((w) => w.length >= 4)), pessoas.map((p) => p.n), d.jogos.map((j) => j.n), d.itens.map((i) => i.n), ...pessoas.map((p) => p.a || []), ...d.itens.map((i) => (i.a ? i.a.split(' | ') : [])));
    return parecidos(nomes, e.q, 3);
  }
  // endereco de pagina da wiki (pode levar #sala=...): so dentro de wiki/
  const paginaSegura = (u) => typeof u === 'string' && /^wiki\/[a-z0-9-]+\/[\w\-./#=&%]*$/.test(u) && u.indexOf('..') < 0;

  const api = { quisDizer: quisDizer, filtrarPaginas: filtrarPaginas,pessoasPara: pessoasPara, resultadosDaWiki: resultadosDaWiki, paginaSegura: paginaSegura, PASSO: PASSO, norm: norm, chave: chave, lerEstado: lerEstado, escreverEstado: escreverEstado, textoValido: textoValido, ativo: ativo, filtrar: filtrar, ordenar: ordenar, fmtData: fmtData, caminhoSeguro: caminhoSeguro, imagemSegura: imagemSegura };
  window.BrubaoSecao = api;

  /* ---------------- tela ---------------- */
  const raiz = document.querySelector('.secao-busca');
  if (!raiz) return;
  const form = raiz.querySelector('.secao-form');
  const campo = form.querySelector('input[name="q"]');
  const ordem = form.querySelector('select[name="o"]');
  const status = form.querySelector('.busca-status');
  const layout = raiz.querySelector('.secao-layout');
  const menu = raiz.querySelector('.secao-menu'); // so Reviews (plataforma) e Wiki (jogo) tem
  const itensDoMenu = menu ? Array.prototype.slice.call(menu.querySelectorAll('.secao-item')) : []; // nivel 1 (e "Todos")
  const paineis = menu ? Array.prototype.slice.call(menu.querySelectorAll('.secao-sub')) : []; // nivel 2: os jogos de cada franquia (so a Wiki)
  const subitens = menu ? Array.prototype.slice.call(menu.querySelectorAll('.secao-subitem')) : [];
  const grupo = menu && !raiz.getAttribute('data-paginas') ? menu.getAttribute('data-grupo') : ''; // na Wiki o menu fica escondido (estante.css): um "?jogo=" no endereco nao filtra
  const grupos = grupo ? (paineis.length ? [grupo, 'sub'] : [grupo]) : [];
  const ver = raiz.querySelector('.secao-ver');
  const grade = raiz.querySelector('.secao-resultados');
  const mais = raiz.querySelector('.secao-mais');
  const maisBotao = mais.querySelector('button');
  const estatico = raiz.querySelector('.secao-estatico');
  const src = raiz.getAttribute('data-src');
  const um = raiz.getAttribute('data-um') || 'resultado';
  const varios = raiz.getAttribute('data-varios') || 'resultados';

  // as paginas da wiki (so onde o gerador pos data-paginas): o bloco delas vem antes do das materias, cada um com o seu titulo
  const srcPaginas = raiz.getAttribute('data-paginas');
  const PASSO_PAGINAS = 12;
  let paginas = null, baixandoPaginas = null, achadas = [], gente = [], paginasMostradas = PASSO_PAGINAS;
  let blocoGente = null, listaGente = null, blocoPaginas = null, listaPaginas = null, maisPaginas = null, tituloMaterias = null;

  let dados = null; // itens do JSON, baixados uma vez
  let baixando = null;
  let atual = []; // resultado da busca de agora, ja ordenado
  let mostrados = PASSO;
  let rodada = 0; // descarta a resposta de uma busca que ja foi trocada por outra
  let espera = 0;

  function el(tag, props, filhos) {
    const e = document.createElement(tag);
    Object.keys(props || {}).forEach((k) => { e[k] = props[k]; });
    (filhos || []).forEach((f) => { if (f) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  const icones = {};
  const modeloIcones = document.getElementById('secao-icones');
  if (modeloIcones) modeloIcones.content.querySelectorAll('[data-cat]').forEach((s) => { icones[s.getAttribute('data-cat')] = s.firstElementChild; });

  // mesmo desenho do cartao gerado no HTML (modelos.mjs, cartao)
  function cartao(it) {
    if (!caminhoSeguro(it.u)) return null;
    const a = el('a', { className: 'news-card', href: it.u });
    const thumb = el('span', { className: 'thumb' });
    if (imagemSegura(it.i)) thumb.appendChild(el('img', { src: it.i, alt: '', loading: 'lazy' }));
    const tag = el('span', { className: 'tag' });
    if (icones[it.c]) tag.appendChild(icones[it.c].cloneNode(true));
    tag.appendChild(document.createTextNode(' ' + it.c));
    const corpo = el('span', { className: 'news-body' }, [tag, el('b', { className: 'news-title', textContent: it.t })]);
    if (it.r) corpo.appendChild(el('span', { className: 'news-excerpt', textContent: it.r }));
    if (it.dt) corpo.appendChild(el('small', { className: 'news-date', textContent: fmtData(it.dt) }));
    a.appendChild(thumb);
    a.appendChild(corpo);
    return a;
  }

  const escolhido = () => itensDoMenu.filter((b) => b.getAttribute('aria-pressed') === 'true' && b.getAttribute('data-v'))[0] || null; // nivel 1 (franquia, plataforma)
  const painelAberto = () => paineis.filter((p) => !p.hidden)[0] || null;
  const subEscolhido = () => { const p = painelAberto(); return p ? Array.prototype.filter.call(p.querySelectorAll('.secao-subitem'), (b) => b.getAttribute('aria-pressed') === 'true')[0] || null : null; }; // nivel 2 (jogo)
  function lerDaTela() {
    const e = { q: campo.value.slice(0, MAX_Q), f: {}, o: ordem && ordem.value === 'az' ? 'az' : 'recentes' };
    const item = escolhido();
    if (item) {
      e.f[grupo] = [item.getAttribute('data-v')];
      const sub = subEscolhido();
      if (sub) e.f.sub = [sub.getAttribute('data-v')];
    }
    return e;
  }
  function marcarItem(v) { // um item de cada vez; "" = o primeiro item do menu ("Todos"/"Todas")
    itensDoMenu.forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-v') === v ? 'true' : 'false'));
    paineis.forEach((p) => { p.hidden = !v || p.getAttribute('data-pai') !== v; }); // so a franquia escolhida mostra a lista dos jogos dela
    itensDoMenu.forEach((b) => { if (b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', b.getAttribute('data-v') === v ? 'true' : 'false'); });
    marcarSub('');
  }
  function marcarSub(v) { // um jogo de cada vez, dentro da franquia aberta; o item da franquia fica so com o contorno enquanto um jogo esta escolhido
    const p = painelAberto();
    subitens.forEach((b) => b.setAttribute('aria-pressed', p && b.parentNode === p && v && b.getAttribute('data-v') === v ? 'true' : 'false'));
    itensDoMenu.forEach((b) => b.classList.toggle('secao-pai', !!v && b.getAttribute('aria-pressed') === 'true'));
  }
  function pintar(e) {
    campo.value = e.q;
    marcarItem(e.f[grupo] && e.f[grupo][0] ? e.f[grupo][0] : '');
    if (e.f.sub && e.f.sub[0]) marcarSub(e.f.sub[0]);
    if (ordem) ordem.value = e.o;
  }
  // link para a pagina do que esta escolhido (na Wiki: a do jogo, ou a da franquia), logo acima dos resultados
  function mostrarVer() {
    const item = subEscolhido() || escolhido();
    const href = item ? item.getAttribute('data-href') : '';
    ver.textContent = '';
    if (item && href && caminhoSeguro(href)) {
      const nome = item.firstChild ? item.firstChild.textContent.trim() : '';
      ver.appendChild(el('a', { href: href, textContent: 'Ver a página de ' + nome + ' →' }));
      ver.hidden = false;
    } else ver.hidden = true;
  }
  function baixar() {
    if (dados) return Promise.resolve(dados);
    if (!baixando) {
      baixando = fetch(new URL(src, document.baseURI).href, { cache: 'default' })
        .then((r) => { if (!r.ok) throw new Error(src + ': ' + r.status); return r.json(); })
        .then((d) => { if (!d || !Array.isArray(d.itens)) throw new Error(src + ': formato inesperado'); dados = d.itens; return dados; })
        .catch((err) => { baixando = null; throw err; }); // falha nunca fica gravada: a proxima tentativa baixa de novo
    }
    return baixando;
  }
  function baixarPaginas() {
    if (!srcPaginas) return Promise.resolve(null);
    if (paginas) return Promise.resolve(paginas);
    if (!baixandoPaginas) {
      baixandoPaginas = fetch(new URL(srcPaginas, document.baseURI).href, { cache: 'default' })
        .then((r) => { if (!r.ok) throw new Error(srcPaginas + ': ' + r.status); return r.json(); })
        .then((d) => { if (!d || !Array.isArray(d.itens) || !Array.isArray(d.jogos)) throw new Error(srcPaginas + ': formato inesperado'); paginas = d; return paginas; })
        .catch((err) => { baixandoPaginas = null; throw err; });
    }
    return baixandoPaginas;
  }
  function itemDePagina(i) {
    if (!paginaSegura(i.u)) return null;
    const texto = el('span', { className: 'secao-pagina-texto' }, [el('b', { textContent: i.n }), el('span', { textContent: i.t === 'Jogo' ? 'Jogo' : i.t + ' · ' + paginas.jogos[i.j].n })]);
    const mini = imagemSegura(i.i) ? el('img', { src: i.i, alt: '', loading: 'lazy' }) : null;
    return el('li', {}, [el('a', { href: i.u }, [mini, texto])]);
  }
  // o botao mostra o nome curto do jogo ("RE 3 Remake"); o leitor de tela le o nome inteiro, com a pessoa
  function curto(nome) {
    const s = el('span', { textContent: nome.replace(/^Resident Evil /, 'RE ') });
    s.setAttribute('aria-hidden', 'true');
    return s;
  }
  // um resultado so por pessoa: o link (foto, nome, quem e e os dados) e, dentro do mesmo item, um botao por jogo
  function cartaoDaPessoa(p, k) {
    if (!paginaSegura(p.u)) return null;
    const nome = el('h3', { className: 'secao-bio-nome', id: 'bio-' + k, textContent: p.n });
    const foto = imagemSegura(p.f) ? el('img', { src: p.f, alt: '', loading: 'lazy' }) : null;
    if (foto && p.o) foto.style.objectPosition = p.o;
    const dados = p.d && p.d.length ? el('dl', {}, p.d.slice(0, 2).map((x) => el('div', {}, [el('dt', { textContent: x[0] }), el('dd', { textContent: x[1] })]))) : null;
    const texto = el('div', { className: 'secao-bio-texto' }, [nome, p.l ? el('p', { textContent: p.l }) : null, dados]);
    const ir = el('a', { className: 'secao-bio-link', href: p.u }, [el('span', { className: 'sr-only', textContent: p.s ? 'Ver a página de ' + p.n + ' na série inteira' : 'Ver a página de ' + p.n })]);
    const botoes = el('ul', { className: 'secao-bio-jogos' }, p.g.filter((g) => paginaSegura(g[1])).map((g) => el('li', {}, [
      el('a', { href: g[1] }, [curto(paginas.jogos[g[0]].n), el('span', { className: 'sr-only', textContent: p.n + ' em ' + paginas.jogos[g[0]].n })])])));
    botoes.setAttribute('aria-label', 'Em cada jogo');
    const caixa = el('article', { className: 'secao-bio' }, [foto, texto, ir, botoes]);
    caixa.setAttribute('aria-labelledby', 'bio-' + k);
    return el('li', {}, [caixa]);
  }
  function montarBlocos() {
    if (!srcPaginas || blocoPaginas) return;
    listaPaginas = el('ul', { className: 'secao-paginas' });
    const botao = el('button', { type: 'button', className: 'btn', textContent: 'Ver mais páginas' });
    maisPaginas = el('div', { className: 'busca-mais', hidden: true }, [botao]);
    blocoPaginas = el('div', { className: 'secao-bloco', hidden: true }, [el('h2', { className: 'secao-bloco-titulo', textContent: 'Páginas da wiki' }), listaPaginas, maisPaginas]);
    tituloMaterias = el('h2', { className: 'secao-bloco-titulo', textContent: 'Matérias e vídeos', hidden: true });
    listaGente = el('ul', { className: 'secao-bios' });
    blocoGente = el('div', { className: 'secao-bloco', hidden: true }, [el('h2', { className: 'secao-bloco-titulo', textContent: 'Personagens' }), listaGente]);
    grade.parentNode.insertBefore(blocoGente, grade);
    grade.parentNode.insertBefore(blocoPaginas, grade);
    grade.parentNode.insertBefore(tituloMaterias, grade);
    botao.addEventListener('click', () => {
      const antes = paginasMostradas;
      paginasMostradas += PASSO_PAGINAS;
      // quantas paginas estao abertas fica na entrada do historico: ao voltar de uma delas, a lista volta do mesmo tamanho
      try { history.replaceState({ q: campo.value, pg: paginasMostradas }, ''); } catch (err) { /* sem historico */ }
      const novos = achadas.slice(antes, paginasMostradas).map(itemDePagina).filter(Boolean);
      novos.forEach((li) => listaPaginas.appendChild(li));
      maisPaginas.hidden = achadas.length <= paginasMostradas;
      dizer(resumo());
      if (novos[0]) novos[0].firstChild.focus();
    });
  }
  function desenharPaginas() {
    if (!blocoPaginas) return;
    listaPaginas.textContent = '';
    achadas.slice(0, paginasMostradas).forEach((i) => { const li = itemDePagina(i); if (li) listaPaginas.appendChild(li); });
    maisPaginas.hidden = achadas.length <= paginasMostradas;
    blocoPaginas.hidden = !achadas.length;
    tituloMaterias.hidden = !(achadas.length || gente.length) || !atual.length;
    listaGente.textContent = '';
    gente.forEach((p, k) => { const li = cartaoDaPessoa(p, k); if (li) listaGente.appendChild(li); });
    blocoGente.hidden = !gente.length;
  }
  const dizer = (t) => { if (status.textContent !== t) status.textContent = t; };
  // quantos cartoes estao mesmo na tela: os da ultima fileira incompleta ficam guardados (fileira.js) ate o proximo "Ver mais"
  const naTela = () => grade.querySelectorAll('.news-card:not([data-sobra])').length;
  document.addEventListener('fileira', () => { if (!grade.hidden && atual.length) dizer(resumo()); });
  const contar = (n) => n + ' ' + (n === 1 ? um : varios);
  function mostrarLista(sim) {
    if (estatico) estatico.hidden = !sim;
    grade.hidden = sim;
    if (sim) { mais.hidden = true; ver.hidden = true; }
    if (sim && blocoPaginas) { blocoPaginas.hidden = true; blocoGente.hidden = true; tituloMaterias.hidden = true; }
  }
  function resumo() {
    if (achadas.length || gente.length) { // conta tudo, e diz quanto e de cada bloco
      const partes = [[gente.length, 'personagem', 'personagens'], [achadas.length, 'página da wiki', 'páginas da wiki'], [atual.length, 'matéria', 'matérias']]
        .filter((x) => x[0]).map((x) => x[0] + ' ' + (x[0] === 1 ? x[1] : x[2]));
      return contar(gente.length + achadas.length + atual.length) + ': ' + (partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' : '') + partes[partes.length - 1];
    }
    if (!atual.length) return 'Nenhum resultado.';
    const n = naTela(); // sem "os primeiros / as primeiras": a frase serve para noticias, reviews, listas e conteudos
    return contar(atual.length) + (atual.length > n ? ' (mostrando ' + n + ')' : '');
  }
  function desenhar() {
    grade.textContent = '';
    mostrarLista(false);
    mostrarVer();
    desenharPaginas();
    if (!atual.length && (achadas.length || gente.length)) mais.hidden = true;
    else if (!atual.length) {
      const jogo = subEscolhido();
      // na Wiki o menu fica escondido (estante.css): a frase nao fala dele
      const aviso = jogo && !textoValido(campo.value) ? 'Ainda não há conteúdo de ' + jogo.firstChild.textContent.trim() + ' aqui. Em breve.' : menu && !srcPaginas ? 'Nada encontrado. Tente outras palavras ou outra opção do menu.' : 'Nada encontrado. Tente outras palavras.';
      const p = el('p', { className: 'busca-aviso', textContent: aviso });
      p.style.gridColumn = '1 / -1';
      const quis = quisDizer(paginas, lerDaTela(), window.BrubaoBusca && window.BrubaoBusca.parecidos);
      if (quis.length) {
        p.appendChild(document.createTextNode(' Você quis dizer: '));
        quis.forEach((t, k) => {
          if (k) p.appendChild(document.createTextNode(', '));
          p.appendChild(el('a', { className: 'busca-atalho', href: window.location.pathname + '?q=' + encodeURIComponent(t), textContent: t }));
        });
      }
      grade.appendChild(p);
      mais.hidden = true;
    } else {
      atual.slice(0, mostrados).forEach((it) => { const c = cartao(it); if (c) grade.appendChild(c); });
      mais.hidden = atual.length <= mostrados;
    }
    dizer(resumo());
  }
  function falhou() {
    status.textContent = '';
    status.appendChild(document.createTextNode('Não deu para carregar a busca. '));
    status.appendChild(el('button', { type: 'button', className: 'sr-retry', textContent: 'Tentar de novo', onclick: aplicar }));
  }
  function aplicar() {
    clearTimeout(espera);
    const e = lerDaTela();
    const antes = history.state; // o que a entrada guardou do "Ver mais paginas" (vale so para o mesmo texto)
    const abertas = antes && antes.q === campo.value && antes.pg > PASSO_PAGINAS ? antes.pg : PASSO_PAGINAS;
    try { history.replaceState(abertas > PASSO_PAGINAS ? antes : null, '', window.location.pathname + escreverEstado(e, grupos) + window.location.hash); } catch (err) { /* sem historico (ex.: previa): segue sem guardar na URL */ }
    if (!ativo(e)) { rodada++; atual = []; achadas = []; gente = []; mostrarLista(true); dizer(''); return; }
    const minha = ++rodada;
    dizer('Buscando…');
    Promise.all([baixar(), textoValido(e.q) ? baixarPaginas() : null]).then(([itens, d]) => {
      if (minha !== rodada) return;
      atual = ordenar(filtrar(itens, e), e.o);
      const daWiki = resultadosDaWiki(d, e);
      achadas = daWiki.paginas;
      gente = daWiki.pessoas;
      mostrados = PASSO;
      paginasMostradas = abertas;
      montarBlocos();
      desenhar();
    }).catch(() => { if (minha === rodada) falhou(); });
  }

  form.addEventListener('submit', (ev) => { ev.preventDefault(); aplicar(); });
  campo.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(aplicar, ESPERA_DIGITANDO); });
  campo.addEventListener('search', aplicar); // o "x" nativo do campo de busca
  if (menu) {
    menu.addEventListener('click', (ev) => {
      const alvo = ev.target.closest ? ev.target : null;
      const sub = alvo ? alvo.closest('.secao-subitem') : null;
      const topo = alvo ? alvo.closest('.secao-item') : null;
      if (sub) { marcarSub(sub.getAttribute('aria-pressed') === 'true' ? '' : sub.getAttribute('data-v')); aplicar(); return; } // clicar no jogo ja escolhido volta para a franquia
      if (!topo) return;
      const v = topo.getAttribute('data-v');
      if (v && topo.getAttribute('aria-pressed') === 'true' && subEscolhido()) marcarSub(''); // franquia com um jogo escolhido: volta para a franquia inteira
      else marcarItem(v && topo.getAttribute('aria-pressed') !== 'true' ? v : ''); // senao abre a franquia; clicar de novo nela (ou em "Todos") volta para tudo
      aplicar();
    });
  }
  if (ordem) ordem.addEventListener('change', aplicar);
  maisBotao.addEventListener('click', () => {
    const antes = mostrados;
    mostrados += PASSO;
    const novos = atual.slice(antes, mostrados).map(cartao).filter(Boolean);
    novos.forEach((c) => grade.appendChild(c));
    mais.hidden = atual.length <= mostrados;
    dizer(resumo());
    if (novos[0]) novos[0].focus(); // o botao pode sumir: o foco vai para o primeiro cartao novo
  });
  // baixa os dados assim que a pessoa mexe no formulario ou no menu (a primeira busca ja responde na hora)
  const adiantar = () => { baixar().catch(() => {}); };
  form.addEventListener('focusin', adiantar, { once: true });
  form.addEventListener('focusin', () => { baixarPaginas().catch(() => {}); }, { once: true }); // o indice das paginas e maior: so com o campo, nunca so por passar no menu
  if (menu) menu.addEventListener('pointerenter', adiantar, { once: true });

  // abre a pagina com a busca na URL (link compartilhado): so vale o item que existe no menu desta pagina
  const inicial = lerEstado(window.location.search, grupos);
  if (grupo && inicial.f[grupo]) {
    const validos = itensDoMenu.map((b) => b.getAttribute('data-v'));
    inicial.f[grupo] = inicial.f[grupo].filter((v) => v && validos.indexOf(v) >= 0).slice(0, 1);
    if (!inicial.f[grupo].length) delete inicial.f[grupo];
  }
  if (inicial.f.sub) { // o jogo da URL precisa existir na franquia escolhida
    const painel = paineis.filter((p) => inicial.f[grupo] && p.getAttribute('data-pai') === inicial.f[grupo][0])[0];
    const validosSub = painel ? Array.prototype.map.call(painel.querySelectorAll('.secao-subitem'), (b) => b.getAttribute('data-v')) : [];
    inicial.f.sub = inicial.f.sub.filter((v) => validosSub.indexOf(v) >= 0).slice(0, 1);
    if (!inicial.f.sub.length) delete inicial.f.sub;
  }
  if (!ordem) inicial.o = 'recentes';
  form.hidden = false;
  if (menu) { menu.hidden = false; layout.classList.add('com-menu'); }
  pintar(inicial);
  if (ativo(inicial)) aplicar();
})();
