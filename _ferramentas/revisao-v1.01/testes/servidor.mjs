// Servidor local que se comporta como o GitHub Pages para MEDIR desempenho: comprime texto (gzip) e manda Cache-Control: max-age=600.
// (o "python -m http.server" nao comprime, o que faz paginas grandes parecerem 8x mais pesadas do que serao no ar)
// Uso: node servidor.mjs PORTA PASTA [--rede]    Ex.: node servidor.mjs 8105 ../../../_site
// Abre so neste PC. Abre tambem para a rede de casa (celular) na porta 8113, a homologacao, ou com --rede.
// Nas portas dos ambientes (8111 dev, 8112 QA, 8113 homologacao) a pagina sai com o nome do ambiente: faixa no pe e no titulo da aba.
// A faixa entra so na hora de entregar: nunca e gravada nos arquivos, entao nao vai para a producao nem aparece na comparacao.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [porta, pasta] = [Number(process.argv[2] ?? 8105), path.resolve(process.argv[3] ?? '.')];
const NA_REDE = porta === 8113 || process.argv.includes('--rede'); // 8113 = homologacao: o Bruno confere tambem no celular
const DESTE_PC = /^(::1$|127\.|::ffff:127\.)/;
const AMBIENTE = { // porta: nome, cor da faixa, cor da letra, nome no endereco
  8111: ['DEV', '#1d5fbf', '#ffffff', 'dev'],
  8112: ['QA', '#f2b200', '#111111', 'qa'],
  8113: ['HOMOLOGAÇÃO', '#b3261e', '#ffffff', 'homologacao'],
}[porta];
const ENDERECO = `http://${AMBIENTE ? `${AMBIENTE[3]}.` : ''}localhost:${porta}`;

function comFaixa(html) {
  const [nome, fundo, letra] = AMBIENTE;
  // 14 px no pe: fica abaixo do botao "voltar ao indice" (bottom: 14px) e nao pega o menu nem a barra de leitura, que sao no topo
  const faixa = `<div data-ambiente="${nome}" style="position:fixed;left:0;right:0;bottom:0;height:14px;z-index:2147483647;pointer-events:none;background:${fundo};color:${letra};font:700 10px/14px system-ui,sans-serif;letter-spacing:3px;text-align:center">${nome}</div>`
    // a busca troca o titulo da aba por script: o nome volta para o comeco
    + `<script>(function(t,p){if(!t)return;function f(){if(document.title.indexOf(p)!==0)document.title=p+document.title}new MutationObserver(f).observe(t,{childList:true});f()})(document.querySelector('title'),'[${nome}] ')</script>`;
  const comTitulo = html.replace('<title>', () => `<title>[${nome}] `);
  const fim = comTitulo.lastIndexOf('</body>');
  return fim < 0 ? comTitulo + faixa : comTitulo.slice(0, fim) + faixa + comTitulo.slice(fim);
}
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const COMPRIME = new Set(['.html', '.css', '.js', '.json', '.svg', '.xml', '.txt']);

// so para uso local: POST /__salvar/NOME.ext com o arquivo em base64 grava em _estresse/saida/ (serve para tirar uma imagem desenhada no navegador)
const SAIDA = path.resolve(pasta, '..', '..', 'saida');
function atender(req, res) {
  // grava arquivo no disco: so aceita pedido vindo deste PC, mesmo com o servidor aberto na rede
  if (req.method === 'POST' && req.url.startsWith('/__salvar/') && DESTE_PC.test(req.socket.remoteAddress ?? '')) {
    const nome = path.basename(decodeURIComponent(req.url.slice(10)));
    const partes = []; req.on('data', (d) => partes.push(d)); req.on('end', () => { fs.mkdirSync(SAIDA, { recursive: true }); fs.writeFileSync(path.join(SAIDA, nome), Buffer.from(Buffer.concat(partes).toString(), 'base64')); res.writeHead(204, { 'Access-Control-Allow-Origin': '*' }); res.end(); });
    return;
  }
  const url = decodeURIComponent(req.url.split('?')[0]);
  let arq = path.join(pasta, url.endsWith('/') ? `${url}index.html` : url);
  if (!path.extname(arq) && !url.endsWith('/') && fs.existsSync(`${arq}.html`)) arq = `${arq}.html`; // como o GitHub Pages: /noticias/nome abre noticias/nome.html
  if (!arq.startsWith(pasta) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) {
    const nf = path.join(pasta, '404.html');
    const corpo = fs.existsSync(nf) ? fs.readFileSync(nf, 'utf8') : 'nao encontrado';
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(AMBIENTE ? comFaixa(corpo) : corpo); return;
  }
  const ext = path.extname(arq).toLowerCase();
  const cab = { 'Content-Type': TIPOS[ext] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600', Date: new Date().toUTCString() };
  let dados = fs.readFileSync(arq);
  if (AMBIENTE && ext === '.html') dados = Buffer.from(comFaixa(dados.toString('utf8')));
  if (COMPRIME.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) { const z = zlib.gzipSync(dados, { level: 6 }); res.writeHead(200, { ...cab, 'Content-Encoding': 'gzip', 'Content-Length': z.length }); res.end(req.method === 'HEAD' ? undefined : z); return; }
  res.writeHead(200, { ...cab, 'Content-Length': dados.length }); res.end(req.method === 'HEAD' ? undefined : dados);
}
const aviso = () => console.log(`servindo ${pasta} em ${ENDERECO}${NA_REDE ? ' (tambem na rede de casa)' : ' (so neste PC)'}`);
if (NA_REDE) http.createServer(atender).listen(porta, aviso);
else {
  http.createServer(atender).listen(porta, '127.0.0.1', aviso);
  http.createServer(atender).listen(porta, '::1').on('error', (e) => { if (e.code === 'EADDRINUSE') throw e; }); // "localhost" tambem pode vir pelo IPv6
}
