// A WIKI DE CADA JOGO (26/12/2026): as paginas /wiki/<jogo>/..., a estante de /wiki/<serie> e as portas de /wiki.
// O texto e escrito na maquete (portal\tecnologia\maquete-wiki\, fora deste repositorio) e chega aqui por `python exportar.py`:
//   _conteudo/wikis/paginas/<jogo>/**.html   a pagina inteira, com os marcadores de cabecalho e rodape (o gerador poe os do site)
//   _conteudo/wikis/arquivos/**              css, js e indice da busca de cada jogo: copiados para wiki/
//   _conteudo/wikis/estante.json             a estante da serie e o destaque de /wiki
//   _conteudo/imagens-wiki.json              as imagens, que moram no R2 (npm run enviar-imagens)
// Nada em wiki/<jogo>/ e editado a mao. Sem a pasta _conteudo/wikis, o site fica como antes.
import fs from 'node:fs';
import path from 'node:path';
import { ErroDeDados, desescapar, esc, lerJson, slugify } from './util.mjs';

const listar = (dir, rel = '') => (fs.existsSync(path.join(dir, rel)) ? fs.readdirSync(path.join(dir, rel), { withFileTypes: true }) : [])
  .flatMap((e) => { const r = rel ? `${rel}/${e.name}` : e.name; return e.isDirectory() ? listar(dir, r) : [r]; });
const ler = (arq) => fs.readFileSync(arq, 'utf8').replace(/\r\n/g, '\n');

/** a estante exportada, ou null quando nao ha wiki de jogo */
export function estanteDaWiki(ctx) {
  const arq = path.join(ctx.site, '_conteudo', 'wikis', 'estante.json');
  return fs.existsSync(arq) ? lerJson(arq, '_conteudo/wikis/estante.json') : null;
}

/** uma pagina de dentro de um jogo (tem a roupa do jogo: sem o modo claro) */
export const ehPaginaDeJogo = (rel) => /^wiki\/[^/]+\//.test(rel);

export function construirWikiDosJogos(ctx) {
  const { site, escrever, social } = ctx;
  const base = path.join(site, '_conteudo', 'wikis');
  const paginas = path.join(base, 'paginas');
  for (const rel of listar(path.join(base, 'arquivos'))) escrever(`wiki/${rel}`, ler(path.join(base, 'arquivos', rel)));
  for (const rel of listar(paginas)) {
    let html = ler(path.join(paginas, rel));
    const titulo = desescapar(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
    const descricao = desescapar(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '');
    const url = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
    // a previa de compartilhamento leva a primeira imagem propria da pagina (o logo, transparente, nao serve); sem nenhuma, a do site
    const og = [...html.matchAll(/<img\b[^>]*\ssrc="(https:\/\/img\.brubaogg\.com\.br\/wiki\/[^"]+\.(?:jpe?g|png|webp))"/g)].map((m) => m[1]).find((u) => !/\/logo-[^/]*$/.test(u));
    html = html.replace(/(<meta name="description" content="[^"]*">)/, (m) => `${m}\n${social({ titulo, descricao, url, og })}`);
    escrever(`wiki/${rel}`, html);
  }
  const estante = estanteDaWiki(ctx);
  if (!estante) return;
  montarEstante(ctx, estante);
  indiceDasPaginas(ctx, estante);
  // um atalho na busca do site para cada jogo com wiki (as paginas de dentro nao entram no indice)
  for (const j of estante.jogos.filter((x) => x.pronta)) ctx.indice.push({ t: `${j.nome} (Wiki)`, u: j.url.slice(1), c: 'Wiki' });
}

// ---------- a busca de /wiki acha tambem as paginas de dentro de cada jogo ----------
// Um arquivo so, baixado pelo secao.js quando a pessoa toca no campo: cada jogo publicado entra com a propria capa e com o busca.json dele. Jogo novo entra sozinho.
export const INDICE_DAS_PAGINAS = 'assets/data/secao/wiki-paginas.json';
function indiceDasPaginas(ctx, s) {
  const jogos = [], itens = [];
  for (const j of s.jogos.filter((x) => x.pronta)) {
    const slug = j.url.split('/')[2], n = jogos.push({ s: slug, f: s.serie, n: j.nome }) - 1;
    const apelidos = apelidosDoJogo(slug);
    itens.push({ n: j.nome, t: 'Jogo', u: `wiki/${slug}/`, ...(apelidos ? { a: apelidos } : {}), j: n });
    const arq = path.join(ctx.site, '_conteudo', 'wikis', 'arquivos', slug, 'busca.json');
    if (!fs.existsSync(arq)) { ctx.avisos.push(`wiki: ${slug} nao tem busca.json; a busca da Wiki so acha a capa dele`); continue; }
    // "d" (a linha de detalhe) nao entra: a busca de /wiki mostra nome, tipo e jogo
    for (const i of lerJson(arq, `_conteudo/wikis/arquivos/${slug}/busca.json`)) {
      if (i.u.startsWith('../')) continue; // o atalho para a pagina da serie: aqui ela entra pelo cartao de biografia
      const u = `wiki/${slug}/${i.u.replace(/^\.\//, '')}`, mini = SEM_MINIATURA.has(i.t) || u.includes('#') ? null : imagemDaPagina(ctx, u);
      itens.push({ n: i.n, t: i.t, u, ...(i.a ? { a: i.a } : {}), ...(mini ? { i: mini } : {}), j: n });
    }
  }
  const gente = umaPorPessoa(ctx, s, jogos, itens);
  ctx.escrever(INDICE_DAS_PAGINAS, `${JSON.stringify({ jogos, itens, pessoas: gente.map((p) => p.cartao) })}\n`);
  ctx.escrever(PERSONAGENS_DA_BUSCA, `${JSON.stringify(gente.map((p) => p.sugestao))}\n`);
}
// como a pessoa escreve o nome do jogo: "re2", "re 3 remake", "resident evil zero"
function apelidosDoJogo(slug) {
  const m = slug.match(/^resident-evil-(\d+)(-remake)?$/);
  if (!m) return '';
  const [, numero, remake] = m, fim = remake ? ' remake' : '';
  return [`re${numero}${fim}`, `re ${numero}${fim}`, `resident evil ${numero}${fim}`, ...(numero === '0' ? ['resident evil zero', 're zero'] : [])].join(' | ');
}
// a miniatura de um resultado: a primeira imagem propria da pagina (o logo, transparente, e as fotos da chamada da serie ficam de fora)
const SEM_MINIATURA = new Set(['Sala', 'Mapa', 'Aba']); // a primeira imagem de uma pagina de mapa e a do menu de mapas, nao a da sala
function primeiraImagem(html) {
  const sem = html.replace(/<a class="serie-chamada"[\s\S]*?<\/a>/, '');
  return [...sem.matchAll(/<img\b[^>]*\ssrc="(https:\/\/img\.brubaogg\.com\.br\/wiki\/[^"]+\.(?:jpe?g|png|webp))"/g)].map((m) => m[1]).find((u) => !/\/logo-[^/]*$/.test(u));
}
function imagemDaPagina(ctx, u) {
  const rel = u.slice('wiki/'.length), arq = path.join(ctx.site, '_conteudo', 'wikis', 'paginas', rel.endsWith('/') ? `${rel}index.html` : `${rel}.html`);
  return fs.existsSync(arq) ? primeiraImagem(ler(arq)) : null;
}

// ---------- as sugestoes do campo do topo: UMA por pessoa, e nao uma por jogo ----------
// Quem esta em um jogo so vai direto a pagina dele; em dois ou mais, a busca da Wiki pelo nome. Quando a pagina unica da pessoa existir
// (wiki/<serie>/<nome>), a sugestao passa a levar a ela sozinha.
export const PERSONAGENS_DA_BUSCA = 'assets/data/personagens.json';
const igual = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function umaPorPessoa(ctx, s, jogos, itens) {
  const serie = s.serie;
  const arq = path.join(ctx.site, '_conteudo', 'wikis', 'biografias.json');
  const bio = fs.existsSync(arq) ? lerJson(arq, '_conteudo/wikis/biografias.json') : { paginas: {}, unicas: {} };
  // o ano de lancamento de cada jogo publicado, para saber qual e o mais recente
  const ano = jogos.map((j) => Number(s.jogos.find((x) => x.url === `/wiki/${j.s}/`)?.lancamento) || 0);
  const paginas = itens.filter((i) => i.t === 'Personagem' && !/\/outros-nomes([#?]|$)/.test(i.u)) // "Outros nomes da historia" nao e pessoa
    .map((i) => ({ nome: i.n, u: i.u, j: i.j, apelidos: (i.a || '').split(' | ').filter(Boolean) }));
  const chama = (p, nome) => igual(p.nome) === igual(nome) || p.apelidos.some((a) => igual(a) === igual(nome));
  // pagina de duas pessoas ("HUNK e Tofu"): quando uma delas tem pagina so dela em outro lugar, a dupla se desfaz, e o jogo conta para cada uma
  const sozinhas = paginas.filter((p) => !/ e /.test(p.nome));
  const de1 = paginas.flatMap((p) => {
    if (!/ e /.test(p.nome) || /^Equipes? /.test(p.nome)) return [p];
    const partes = p.nome.split(' e ');
    const donos = partes.map((n) => sozinhas.find((x) => chama(x, n)));
    if (!donos.some(Boolean)) return [p];
    return partes.map((n, k) => ({ ...p, nome: donos[k]?.nome ?? n, apelidos: [] }));
  });
  // a mesma pessoa: mesmo nome, ou dois nomes que se citam um ao outro nos apelidos (Nicholai Ginovaef e Nikolai Zinoviev)
  const pessoas = [];
  for (const p of de1) {
    const achada = pessoas.find((x) => x.some((y) => igual(y.nome) === igual(p.nome) || (y.apelidos.some((a) => igual(a) === igual(p.nome)) && p.apelidos.some((a) => igual(a) === igual(y.nome)))));
    if (achada) achada.push(p); else pessoas.push([p]);
  }
  const nomes = new Set(pessoas.flatMap((x) => x.map((p) => igual(p.nome))));
  return pessoas.map((x) => {
    const nome = x[0].nome, meus = new Set(x.map((p) => igual(p.nome)));
    // o jogo em que a pessoa aparece so como chefe ou inimigo (Nemesis no remake) tambem conta
    const emJogos = new Set([...x.map((p) => p.j), ...itens.filter((i) => (i.t === 'Chefe' || i.t === 'Inimigo') && meus.has(igual(i.n))).map((i) => i.j)]);
    // apelido que e o nome de outra pessoa sai (a pagina de uma equipe cita quem esta nela)
    const apelidos = [...new Set([...x.flatMap((p) => p.apelidos), ...x.map((p) => p.nome)].filter((a) => igual(a) !== igual(nome) && (meus.has(igual(a)) || !nomes.has(igual(a)))))];
    const unica = x.map((p) => `wiki/${serie}/${slugify(p.nome)}`).find((u) => ctx.saidas.has(`${u}.html`) || ctx.saidas.has(`${u}/index.html`));
    const u = unica ?? (emJogos.size === 1 ? x[0].u : `wiki?q=${encodeURIComponent(nome)}`);
    const sugestao = { t: nome, u, c: `Personagem · ${emJogos.size === 1 ? jogos[[...emJogos][0]].n : `${emJogos.size} jogos`}`, ...(apelidos.length ? { a: apelidos } : {}), n: emJogos.size };
    // o cartao de biografia: da pagina unica quando ha; sem ela, da pagina do jogo mais recente. Um botao por jogo, na pagina da pessoa nele
    const recentes = [...x].sort((a, b) => ano[b.j] - ano[a.j]);
    const botoes = [...emJogos].sort((a, b) => a - b).map((j) => [j, (x.find((p) => p.j === j) ?? itens.find((i) => i.j === j && (i.t === 'Chefe' || i.t === 'Inimigo') && meus.has(igual(i.n)))).u]);
    const semAncora = (p) => bio.paginas[p.u.split('#')[0]];
    const b = (unica && bio.unicas[unica]) || semAncora(recentes.find((p) => semAncora(p)?.foto) ?? recentes[0]) || {};
    const cartao = {
      n: nome, ...(apelidos.length ? { a: apelidos } : {}), u: unica ?? recentes[0].u, ...(unica ? { s: 1 } : {}),
      ...(b.foto ? { f: b.foto, o: b.foco } : {}), ...(b.linha ? { l: b.linha } : {}), ...(b.dados?.length ? { d: b.dados } : {}), g: botoes,
    };
    return { sugestao, cartao };
  });
}

// ---------- /wiki/<serie>: a lista de jogos da lugar a estante; os blocos de "manter" continuam embaixo ----------
function montarEstante(ctx, s) {
  const caminho = `wiki/${s.serie}.html`;
  const html = ctx.saidas.get(caminho);
  if (!html) throw new ErroDeDados(`A estante da Wiki nao achou a pagina ${caminho}, que o gerador devia ter montado (a serie "${s.serie}" precisa de materia e de estar em WIKI.jogos, no config.mjs).`);
  const blocos = s.manter.map((id) => {
    const bloco = html.match(new RegExp(`<section class="[^"]*" id="${id}"[\\s\\S]*?</section>`))?.[0];
    if (!bloco) ctx.avisos.push(`wiki: ${caminho} ficou sem o bloco "${id}" embaixo da estante (nao foi achado na pagina da serie)`);
    return bloco;
  }).filter(Boolean);
  if (!ctx.porTag.get(s.serie)?.itens.length) throw new ErroDeDados(`A estante da Wiki leva a tag/${s.serie}.html, e a tag "${s.serie}" nao tem materia.`);
  const todasDaSerie = `<p class="e-todas"><a class="btn" href="/tag/${s.serie}">Todas as matérias de ${esc(s.nome)}</a></p>`;
  const caixas = s.jogos.map((j) => ({ ...j, tem: contado(ctx, j) })).map((j) => `
          <li data-historia="${j.ordem}" data-lancamento="${j.lancamento}"${j.pronta ? ' class="pronta"' : ''}>
            ${j.url ? `<a href="${j.url}">` : '<a>'}<span class="e-caixa"><img src="${j.capa}" alt="" width="400" height="600"></span>
            <span class="e-etiqueta"><b>${esc(j.nome)}</b><i class="e-passa">${esc(j.passa)}</i><i class="e-sai">${esc(j.sai)}</i><em>${esc(j.tem)}</em></span></a>
          </li>`).join('');
  const botoes = s.ordens.map(([o, r], i) => `<button type="button" data-ordem="${o}" aria-pressed="${i === 0}">${r}</button>`).join('\n          ');
  const todas = s.jogos.every((j) => j.pronta) ? ' todas' : '';
  const corpo = `<main class="p-serie">
      <header class="p-serie-topo">
        <img src="${s.topo}" alt="">
        <div><a class="back" href="/wiki">&larr; Wiki</a><h1>${esc(s.nome)}</h1>
        <p>${esc(s.frase)}</p></div>
      </header>
      <section aria-label="Jogos de ${esc(s.nome)}">
        <div class="e-ordem" role="group" aria-label="Ordem dos jogos">
          ${botoes}
        </div>
        <ol class="e-estante${todas}" data-ordem="${s.ordens[0][0]}"${s.colunas ? ` style="--colunas: ${s.colunas}"` : ''}>${caixas}
        </ol>
      </section>
      ${blocos.join('\n      ')}
      ${todasDaSerie}
    </main>`;
  ctx.saidas.set(caminho, html
    .replace(/<main[\s\S]*<\/main>/, () => corpo)
    .replace('</head>', () => '<link rel="stylesheet" href="/wiki/arte/estante.css">\n</head>')
    .replace('</body>', () => '<script src="/wiki/arte/estante.js" defer></script>\n</body>'));
}

// caixa que leva a uma pagina de tag: a contagem sai das materias de agora, nao do que foi exportado
function contado(ctx, j) {
  const itens = j.url.startsWith('/tag/') ? ctx.porTag.get(j.url.slice('/tag/'.length))?.itens : null;
  if (!itens?.length) return j.tem;
  const todas = (...pastas) => itens.every((x) => pastas.includes(x.cat.pasta));
  const [um, varios] = todas('series') ? ['história', 'histórias'] : todas('noticias', 'gta6-novidades') ? ['notícia', 'notícias'] : ['matéria', 'matérias'];
  return `${itens.length} ${itens.length === 1 ? um : varios}`;
}

// ---------- /wiki: as portas das series e o destaque do jogo novo ----------
export function portasDaWiki(ctx, s, contagemDoGta) {
  const links = s.portas.map((p) => `<a class="p-porta" href="/wiki/${p.serie}"><img src="${p.img}" alt=""><span><b>${esc(p.nome)}</b><i>${esc(p.serie === 'gta' ? `${contagemDoGta} matérias, quase tudo do GTA 6` : p.texto)}</i></span></a>`).join('\n            ');
  const d = s.destaque;
  const nova = d ? `<section class="p-nova" aria-labelledby="p-nova-t">
            <img class="p-nova-fundo" src="${d.fundo}" alt="">
            <div>
              <h2 id="p-nova-t"><span>Wiki nova</span><img src="${d.logo}" alt="${esc(d.nome)}"></h2>
              <ul>
                ${d.abas}
              </ul>
              <a class="btn primary" href="/wiki/${d.slug}/">Entrar no jogo</a>
            </div>
          </section>` : '';
  return `
          <div class="p-portas">
            ${links}
          </div>
          ${nova}
        `;
}
