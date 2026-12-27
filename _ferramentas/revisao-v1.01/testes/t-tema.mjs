// MODO CLARO E BOTAO DE MODO (22/12/2026). As regras do Bruno: o padrao e sempre o escuro; a pessoa troca num botao e o site lembra; nao segue o navegador nem o
// sistema; nao pisca ao abrir; nada fica pela metade. Confere, sem navegador:
//   1. toda pagina com cabecalho tem os tres botoes (cabecalho, Menu e rodape), a linha do topo ANTES do CSS e o tema.js; pagina sem cabecalho nao tem nada disso;
//   2. no style.css, toda regra do claro exige html[data-tema="claro"] (nunca vaza para o escuro), nada esta escrito do jeito novo (regra dentro de regra), o botao do
//      cabecalho so aparece na linha de cima de 1025 px em diante e, de 821 a 1024 px, fora dela, na faixa de secoes (nunca tira largura da busca), e o que o chao
//      claro troca as pecas escuras recebem de volta;
//   3. o tema.js num navegador de mentira: troca, guarda, tres botoes juntos, outra aba, "voltar" do navegador, armazenamento bloqueado, pagina sem botao;
//   4. nem o tema.js nem o CSS leem o tema do sistema;
//   5. a pagina de privacidade diz o que o site guarda.
// O que precisa de navegador (contraste e tela nos dois modos, o texto da busca cabendo de 360 px para cima) esta no layout.js / layout.html, que roda os dois modos.
import vm from 'node:vm';
import { achado, existe, ler, paginasHtml } from './lib.mjs';
import { ehPaginaDeJogo } from '../../gerador/wiki-jogos.mjs';
import { lerCss } from './css-analise.mjs';

const T = 'tema';
const CHAVE = 'bgg-tema';
const CLARO = 'html[data-tema="claro"]';
const LINHA = /<!--site:tema--><script>([\s\S]*?)<\/script><!--\/site:tema-->/;

// ---------- navegador de mentira, so com o que o tema.js e a linha do topo usam ----------
function navegador({ guardado = null, bloqueado = false, botoes = 3 } = {}) {
  const attrs = (ini = {}) => { const m = new Map(Object.entries(ini)); return { getAttribute: (k) => (m.has(k) ? m.get(k) : null), setAttribute: (k, v) => m.set(k, String(v)), removeAttribute: (k) => m.delete(k), hasAttribute: (k) => m.has(k) }; };
  const ouvintes = {};
  const raiz = attrs();
  const meta = attrs({ name: 'theme-color', content: '#302D33' });
  const lista = Array.from({ length: botoes }, () => {
    const rotulo = { textContent: 'Modo claro' }, cliques = [];
    return { ...attrs({ 'aria-label': 'Mudar para o modo claro' }), rotulo, querySelector: (s) => (s === '.tema-rotulo' ? rotulo : null), addEventListener: (t, f) => { if (t === 'click') cliques.push(f); }, clicar: () => cliques.forEach((f) => f()) };
  });
  const criados = [];
  const dados = new Map(guardado ? [[CHAVE, guardado]] : []);
  const armazem = {
    getItem: (k) => { if (bloqueado) throw new Error('bloqueado'); return dados.has(k) ? dados.get(k) : null; },
    setItem: (k, v) => { if (bloqueado) throw new Error('bloqueado'); dados.set(k, String(v)); },
    removeItem: (k) => { if (bloqueado) throw new Error('bloqueado'); dados.delete(k); },
  };
  const document = {
    documentElement: raiz,
    body: { appendChild: (el) => criados.push(el) },
    querySelector: (s) => (s === 'meta[name="theme-color"]' ? meta : s === '.tema-botao' ? lista[0] ?? null : null),
    querySelectorAll: (s) => (s === '.tema-botao' ? lista : []),
    createElement: () => ({ ...attrs(), className: '', textContent: '' }),
  };
  const window = { localStorage: armazem, addEventListener: (t, f) => { (ouvintes[t] ??= []).push(f); }, matchMedia: () => { throw new Error('leu o tema do sistema (matchMedia)'); } };
  const contexto = vm.createContext({ window, document, localStorage: armazem });
  return { raiz, meta, botoes: lista, dados, criados, soltar: (t, e = {}) => (ouvintes[t] ?? []).forEach((f) => f(e)), rodar: (codigo) => vm.runInContext(codigo, contexto) };
}

export default async function () {
  const a = [];
  const ach = (sev, msg, onde = '') => a.push(achado(sev, T, msg, onde));

  // ---------- 1. as paginas ----------
  let comCabecalho = 0, linhaDoTopo = '';
  for (const pagina of paginasHtml()) {
    if (ehPaginaDeJogo(pagina)) { // a pagina de um jogo da Wiki tem as cores do jogo nos dois modos: quem troca e o wiki/comum/modo.js, com a mesma escolha guardada
      const j = ler(pagina), iModo = j.indexOf('setAttribute("data-modo","claro")');
      if (/<!--site:tema-->|assets\/js\/tema\.js/.test(j)) ach('alto', 'pagina de jogo da Wiki com o tema.js do site: ela usa o wiki/comum/modo.js', pagina);
      if (iModo < 0 || iModo > j.search(/<link rel="stylesheet"/)) ach('alto', 'pagina de jogo da Wiki sem a linha do modo claro antes do CSS', pagina);
      if (!/comum\/modo\.js" defer/.test(j) || !/class="tema-botao"/.test(j) || /<body class="[^"]*w-um-modo/.test(j)) ach('alto', 'pagina de jogo da Wiki sem o botao de modo ligado (falta o modo claro no tema.css do jogo?)', pagina);
      continue;
    }
    const h = ler(pagina), n = (re) => (h.match(re) ?? []).length;
    const botoes = n(/<button class="tema-botao"/g), temLinha = n(/<!--site:tema-->/g), temScript = n(/assets\/js\/tema\.js" defer><\/script>/g);
    if (!/<header class="topbar">/.test(h)) { if (botoes || temLinha || temScript) ach('alto', 'pagina sem cabecalho (redirecionamento) nao leva botao de modo, linha do topo nem tema.js', pagina); continue; }
    comCabecalho++;
    if (botoes !== 3) { ach('alto', `a pagina devia ter 3 botoes de modo (cabecalho, Menu e rodape) e tem ${botoes}`, pagina); continue; }
    if (/<button class="tema-botao"[^>]*\bhidden\b/.test(h)) ach('alto', 'o botao de modo nao pode nascer escondido (hidden): ele chegaria atrasado e empurraria o que ja esta na tela', pagina);
    if (!/<button class="tema-botao" type="button" aria-label="Mudar para o modo claro"/.test(h)) ach('alto', 'o botao de modo precisa de type="button" e do nome "Mudar para o modo claro" (o padrao e o escuro)', pagina);
    const compacto = h.replace(/>\s+</g, '><');
    if (!/<\/form><button class="tema-botao"[\s\S]*?<\/button><div class="social-bar">[\s\S]*?<\/header>/.test(compacto)) ach('alto', 'no cabecalho o botao de modo fica entre a busca e as redes', pagina);
    if (!/<div class="menu-topo">[\s\S]*?<button class="tema-botao"[\s\S]*?<\/button><button class="menu-fechar"/.test(compacto)) ach('alto', 'falta o botao de modo no alto do painel do Menu (antes do botao de fechar)', pagina);
    if (!/<div class="footer-col footer-brand">[\s\S]*?<button class="tema-botao"[\s\S]*?<\/button><\/div>/.test(compacto)) ach('alto', 'falta o botao de modo no rodape (coluna da marca, depois das redes)', pagina);
    if (temLinha !== 1 || !LINHA.test(h)) { ach('alto', 'a pagina devia ter UMA linha do topo do modo claro (<!--site:tema-->)', pagina); continue; }
    const iLinha = h.indexOf('<!--site:tema-->'), iCss = h.search(/<link rel="stylesheet"/), iCor = h.indexOf('<meta name="theme-color"');
    if (iCss < 0 || iLinha > iCss) ach('alto', 'a linha do topo do modo claro tem de vir ANTES do CSS (senao a pagina de quem escolheu o claro pisca no escuro)', pagina);
    if (iCor < 0 || iCor > iLinha) ach('medio', 'a meta theme-color tem de vir antes da linha do topo (ela troca a cor da barra do navegador do celular)', pagina);
    if (iLinha > h.indexOf('</head>')) ach('alto', 'a linha do topo do modo claro tem de ficar no <head>', pagina);
    const linha = h.match(LINHA)[1];
    if (!linhaDoTopo) linhaDoTopo = linha; else if (linha !== linhaDoTopo) ach('alto', 'a linha do topo do modo claro devia ser igual em todas as paginas', pagina);
    if (temScript !== 1) ach('alto', `a pagina devia carregar assets/js/tema.js uma vez, com defer (achei ${temScript})`, pagina);
    if (!/<noscript><style>\.tema-botao, \.topbar \.tema-botao \{ display: none; \}/.test(h)) ach('medio', 'sem JavaScript o botao de modo nao faz nada: o <noscript> da pagina devia esconder os tres (o do cabecalho precisa do seletor .topbar .tema-botao, senao a regra que o mostra ganha)', pagina);
    if (/prefers-color-scheme/.test(h)) ach('alto', 'a pagina le o tema do sistema (prefers-color-scheme): o site nao segue o navegador nem o Windows', pagina);
  }
  if (!comCabecalho) ach('critico', 'nenhuma pagina com cabecalho encontrada (rode npm run gerar)');

  // ---------- 2. o CSS ----------
  const css = ler('assets/css/style.css'), regras = lerCss(css).filter((r) => r.tipo === 'regra');
  // as partes de um seletor separadas por virgula (as virgulas de dentro de parenteses, como em :where(a, b), nao separam)
  const partes = (seletor) => { const r = []; let fundo = 0, ini = 0; for (let i = 0; i < seletor.length; i++) { const c = seletor[i]; if (c === '(') fundo++; else if (c === ')') fundo--; else if (c === ',' && !fundo) { r.push(seletor.slice(ini, i).trim()); ini = i + 1; } } r.push(seletor.slice(ini).trim()); return r; };
  const doClaro = regras.filter((r) => r.seletor.includes('data-tema'));
  if (doClaro.length < 30) ach('alto', `o style.css devia trazer o modo claro (regras com ${CLARO}); achei ${doClaro.length}`, 'assets/css/style.css');
  for (const r of doClaro) {
    const soltas = partes(r.seletor).filter((p) => !p.startsWith(CLARO) && !p.startsWith(`:where(${CLARO})`));
    if (soltas.length) ach('alto', `regra do claro que vale tambem no escuro (toda parte do seletor tem de comecar por ${CLARO}): ${soltas[0]} [linha ${r.linha}]`, 'assets/css/style.css');
  }
  if (/prefers-color-scheme/.test(css)) ach('alto', 'o style.css le o tema do sistema (prefers-color-scheme): o site nao segue o navegador nem o Windows', 'assets/css/style.css');
  // regra dentro de regra (jeito novo: navegador sem atualizacao mistura os dois modos, e o leitor deste teste contaria o bloco como uma regra so)
  const aninhadas = regras.filter((r) => /(^|[\s,])&/.test(r.seletor) || r.decls.some(([p, v]) => /[{}]/.test(`${p}${v}`)));
  if (aninhadas.length) ach('alto', `${aninhadas.length} regra(s) escrita(s) do jeito novo (regra dentro de regra): ${aninhadas.slice(0, 3).map((r) => `${r.seletor.slice(0, 50)} [linha ${r.linha}]`).join('; ')}`, 'assets/css/style.css');
  const decl = (r, p) => r?.decls.find(([k]) => k === p)?.[1].trim();
  const chao = regras.find((r) => r.seletor === CLARO && !r.contexto), raizCss = regras.find((r) => r.seletor === ':root' && !r.contexto);
  const pecas = regras.find((r) => !r.contexto && r.seletor.startsWith(`${CLARO} :where(`) && r.decls.some(([p]) => p === '--bg'));
  if (!chao || !pecas) ach('alto', 'faltam no style.css os dois blocos de variaveis do claro (o chao e os paineis e pecas)', 'assets/css/style.css');
  else {
    if (decl(chao, 'color-scheme') !== 'light') ach('medio', 'o bloco do chao claro devia dizer color-scheme: light (barras de rolagem e controles do sistema claros)', 'assets/css/style.css');
    if (decl(raizCss, 'color-scheme') !== 'dark') ach('alto', 'o padrao (:root) tem de continuar color-scheme: dark', 'assets/css/style.css');
    // nada pela metade: o que o chao troca, as pecas que continuam escuras recebem de volta (fora o que so existe no chao claro)
    const soDoChao = new Set(['color-scheme', '--footer', '--anel', '--foco']);
    const devolvidas = new Set(pecas.decls.map(([p]) => p));
    const faltam = chao.decls.map(([p]) => p).filter((p) => !soDoChao.has(p) && !devolvidas.has(p));
    if (faltam.length) ach('alto', `o chao claro troca variaveis que os paineis e as pecas escuras nao recebem de volta (ficariam pela metade): ${faltam.join(', ')}`, 'assets/css/style.css');
    // toda variavel que o claro usa existe no :root (uma variavel sem valor deixa a peca sem cor)
    const definidas = new Set([...raizCss.decls, ...chao.decls, ...pecas.decls].map(([p]) => p));
    const usadas = new Set(doClaro.flatMap((r) => r.decls.flatMap(([, v]) => [...v.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))));
    const semValor = [...usadas].filter((v) => !definidas.has(v));
    if (semValor.length) ach('alto', `o modo claro usa variavel que nao existe: ${semValor.join(', ')}`, 'assets/css/style.css');
  }
  // o botao do cabecalho: escondido por padrao e mostrado so onde ha espaco livre. NA LINHA de cima, so de 1025 px em diante (abaixo disso ele tiraria largura da busca).
  // De 821 a 1024 px (tablet deitado, sem botao "Menu") ele pode aparecer, mas FORA da linha: preso (position: absolute) abaixo dela, na ponta da faixa de secoes.
  // Ate 820 px (cabecalho de uma linha so, com o "Menu") ele nao aparece no cabecalho de jeito nenhum.
  const noTopo = regras.filter((r) => partes(r.seletor).includes('.topbar .tema-botao') && r.decls.some(([p]) => p === 'display'));
  if (!noTopo.some((r) => !r.contexto && decl(r, 'display') === 'none')) ach('alto', 'o botao de modo do cabecalho tem de nascer escondido (.topbar .tema-botao { display: none }) e so aparecer onde ha espaco livre', 'assets/css/style.css');
  for (const r of noTopo.filter((x) => decl(x, 'display') !== 'none')) {
    const min = Number(r.contexto.match(/\(min-width:\s*(\d+)px\)/)?.[1] ?? 0);
    const foraDaLinha = decl(r, 'position') === 'absolute' && /^calc\(100% \+/.test(decl(r, 'top') ?? '');
    if (min < 821) ach('alto', `o botao de modo do cabecalho aparece abaixo de 821 px (${r.contexto || 'sem limite'}): ali o cabecalho e uma linha so e ele tiraria largura da busca`, 'assets/css/style.css');
    else if (min < 1025 && !foraDaLinha) ach('alto', `o botao de modo do cabecalho aparece na linha de cima abaixo de 1025 px (${r.contexto}): ali a linha esta toda ocupada e ele tiraria largura da busca. Nessa faixa ele so pode ficar fora da linha (position: absolute; top: calc(100% + ...))`, 'assets/css/style.css');
  }
  for (const m of css.slice(css.indexOf('/* ===== 33.')).matchAll(/url\("\.\.\/([^"]+)"\)/g)) if (!existe(`assets/${m[1]}`)) ach('alto', `o modo claro aponta para um arquivo que nao existe: assets/${m[1]}`, 'assets/css/style.css');

  // ---------- 3 e 4. o tema.js e a linha do topo, no navegador de mentira ----------
  if (!existe('assets/js/tema.js')) { ach('critico', 'falta assets/js/tema.js'); return a; }
  const js = ler('assets/js/tema.js'), codigo = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  if (/matchMedia|prefers-color-scheme/.test(codigo) || /matchMedia|prefers-color-scheme/.test(linhaDoTopo)) ach('alto', 'o tema.js (ou a linha do topo) le o tema do sistema: so o botao pode trocar o modo', 'assets/js/tema.js');
  if (/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(codigo)) ach('alto', 'o tema.js nao escreve HTML: so atributos e texto', 'assets/js/tema.js');
  if (/cookie/i.test(codigo)) ach('alto', 'o tema.js nao usa cookie: a escolha fica so no localStorage', 'assets/js/tema.js');
  const caso = (nome, f) => { try { const erro = f(); if (erro) ach('alto', `tema.js, ${nome}: ${erro}`, 'assets/js/tema.js'); } catch (e) { ach('alto', `tema.js, ${nome}: deu erro (${e.message})`, 'assets/js/tema.js'); } };
  const claro = (n) => n.raiz.getAttribute('data-tema') === 'claro';
  const nomes = (n) => n.botoes.map((b) => `${b.getAttribute('aria-label')}|${b.rotulo.textContent}`);
  const todos = (n, nome, rotulo) => nomes(n).every((x) => x === `${nome}|${rotulo}`);

  caso('quem nunca clicou', () => {
    const n = navegador(); n.rodar(linhaDoTopo); n.rodar(js);
    if (claro(n)) return 'abriu no claro sem ninguem pedir (o padrao e o escuro)';
    if (!todos(n, 'Mudar para o modo claro', 'Modo claro')) return `os tres botoes deviam dizer "Mudar para o modo claro": ${nomes(n).join(' / ')}`;
    if (n.dados.size) return 'guardou alguma coisa sem a pessoa clicar';
    if (n.meta.getAttribute('content') !== '#302D33') return 'mexeu na cor da barra do navegador no escuro';
  });
  caso('clicar troca e guarda', () => {
    const n = navegador(); n.rodar(linhaDoTopo); n.rodar(js);
    n.botoes[2].clicar(); // o do rodape
    if (!claro(n)) return 'o clique nao ligou o claro';
    if (n.dados.get(CHAVE) !== 'claro') return `devia guardar "${CHAVE}" = "claro"`;
    if (!todos(n, 'Mudar para o modo escuro', 'Modo escuro')) return `os tres botoes deviam mudar de nome juntos: ${nomes(n).join(' / ')}`;
    if (n.meta.getAttribute('content').toLowerCase() !== '#eeede6') return 'a cor da barra do navegador devia virar a do fundo claro';
    if (!n.criados.some((el) => el.getAttribute('role') === 'status' && /claro/i.test(el.textContent))) return 'faltou o aviso para o leitor de tela ("Modo claro ligado.")';
    n.botoes[0].clicar(); // o do cabecalho desfaz
    if (claro(n)) return 'o segundo clique nao voltou ao escuro';
    if (n.dados.has(CHAVE)) return 'quem volta ao escuro nao deixa nada guardado';
    if (n.dados.size) return 'guardou mais do que a chave do modo';
  });
  caso('quem ja escolheu o claro', () => {
    const n = navegador({ guardado: 'claro' }); n.rodar(linhaDoTopo);
    if (!claro(n)) return 'a linha do topo nao ligou o claro antes do CSS (a pagina piscaria)';
    if (n.meta.getAttribute('content').toLowerCase() !== '#eeede6') return 'a linha do topo devia trocar tambem a cor da barra do navegador';
    n.rodar(js);
    if (!todos(n, 'Mudar para o modo escuro', 'Modo escuro')) return 'os botoes deviam abrir dizendo "Mudar para o modo escuro"';
  });
  caso('valor estragado na memoria', () => {
    const n = navegador({ guardado: 'qualquer coisa' }); n.rodar(linhaDoTopo); n.rodar(js);
    if (claro(n)) return 'so a palavra "claro" liga o claro';
  });
  caso('outra aba trocou', () => {
    const n = navegador(); n.rodar(linhaDoTopo); n.rodar(js);
    n.dados.set(CHAVE, 'claro'); n.soltar('storage', { key: CHAVE, newValue: 'claro' });
    if (!claro(n) || !todos(n, 'Mudar para o modo escuro', 'Modo escuro')) return 'a aba nao acompanhou a troca feita em outra aba';
    n.dados.delete(CHAVE); n.soltar('storage', { key: CHAVE, newValue: null });
    if (claro(n)) return 'a aba nao voltou ao escuro junto com a outra';
  });
  caso('"voltar" do navegador', () => {
    const n = navegador(); n.rodar(linhaDoTopo); n.rodar(js);
    n.dados.set(CHAVE, 'claro'); n.soltar('pageshow', { persisted: true }); // a pessoa trocou o modo na pagina seguinte e voltou para esta, guardada pronta
    if (!claro(n)) return 'a pagina guardada pelo navegador nao conferiu a escolha de novo ao voltar';
    n.dados.delete(CHAVE); n.soltar('pageshow', { persisted: true });
    if (claro(n)) return 'a pagina guardada continuou no claro depois de a pessoa voltar ao escuro';
  });
  caso('armazenamento bloqueado', () => {
    const n = navegador({ bloqueado: true }); n.rodar(linhaDoTopo); n.rodar(js);
    if (claro(n)) return 'sem conseguir ler a escolha, o padrao e o escuro';
    n.botoes[0].clicar();
    if (!claro(n)) return 'o botao devia trocar o modo nesta pagina mesmo sem poder guardar';
    n.soltar('pageshow', { persisted: false });
    if (!claro(n)) return 'a pagina voltou atras sozinha depois da troca';
    n.botoes[1].clicar();
    if (claro(n)) return 'o segundo clique nao voltou ao escuro';
  });
  caso('pagina sem botao', () => {
    const n = navegador({ botoes: 0, guardado: 'claro' }); n.rodar(linhaDoTopo); n.rodar(js);
    if (!claro(n)) return 'sem botao a pagina devia continuar no modo guardado';
  });

  // ---------- 5. privacidade ----------
  if (existe('privacidade.html')) {
    const p = ler('privacidade.html');
    if (!/modo claro ou escuro/.test(p) || !/light or dark mode/.test(p)) ach('medio', 'a pagina de privacidade devia dizer, em portugues e em ingles, que o site guarda no navegador a escolha do modo claro ou escuro', 'privacidade.html');
  }

  a.push(achado('info', T, `${comCabecalho} paginas com os 3 botoes de modo, a linha do topo antes do CSS e o tema.js; ${doClaro.length} regras do claro, todas presas a ${CLARO}; 8 cenarios do tema.js`));
  return a;
}
