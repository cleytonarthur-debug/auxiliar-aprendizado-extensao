// Auxiliar de aprendizado - repassa mensagens entre o painel (página principal) e o quadro da aula,
// e salva os arquivos exportados na pasta Downloads/AuxiliarAprendizado/<curso>/.

function toBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function safeName(s) {
  return (s || 'curso').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

// Auto-atualização (extensão "sem compactação"): se algum arquivo mudar no disco, recarrega sozinha,
// mas só quando não houver curso rodando no modo "curso inteiro".
const WATCH = ['manifest.json', 'content.js', 'background.js'];
let lastSig = null;
async function signature() {
  let s = '';
  for (const f of WATCH) {
    try { s += f + ':' + (await (await fetch(chrome.runtime.getURL(f), { cache: 'no-store' })).text()).length + ';'; }
    catch (e) { s += f + ':x;'; }
  }
  return s;
}
// O Chrome põe o background para dormir: o que fica só na memória se perde. Por isso compara
// (1) a versão do manifest.json no disco com a versão carregada e (2) a assinatura guardada no storage.
async function checkUpdate() {
  const rodando = chrome.runtime.getManifest().version;
  let noDisco = rodando;
  try { noDisco = (await (await fetch(chrome.runtime.getURL('manifest.json'), { cache: 'no-store' })).json()).version; } catch (e) { /* manifest em edição */ }
  const sig = await signature();
  const { auxSig } = await chrome.storage.local.get('auxSig');
  const mudou = noDisco !== rodando || (auxSig && auxSig.v === rodando && auxSig.s !== sig);
  if (mudou) {
    const { auxCurso } = await chrome.storage.local.get('auxCurso');
    // Curso rodando há menos de 3 h: espera terminar. Mais que isso, é marca esquecida: atualiza.
    const rodandoCurso = auxCurso && auxCurso.ativo && Date.now() - (auxCurso.inicio || 0) < 3 * 60 * 60 * 1000;
    if (!rodandoCurso) { await chrome.storage.local.remove('auxSig'); chrome.runtime.reload(); return; }
    return;
  }
  if (!auxSig || auxSig.v !== rodando) await chrome.storage.local.set({ auxSig: { v: rodando, s: sig } });
  lastSig = sig;
}
chrome.alarms && chrome.alarms.create('auxUpdate', { periodInMinutes: 0.5 });
chrome.alarms && chrome.alarms.onAlarm.addListener(a => { if (a.name === 'auxUpdate') checkUpdate(); });
checkUpdate();

// Clique no ícone dos óculos: mostra/esconde o painel na aba atual (qualquer site).
chrome.action.onClicked.addListener(tab => {
  if (tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { cmd: 'togglePanel' }, { frameId: 0 }).catch(() => {});
});

// ---------- Google Docs ----------
function abrirDoc(titulo, html, texto) {
  // Guarda o resumo e abre um Google Docs novo na conta logada no Chrome; o content script cola lá.
  return chrome.storage.local.set({ auxDocPendente: { titulo, html, texto, quando: Date.now() } })
    .then(() => chrome.tabs.create({ url: 'https://docs.google.com/document/create', active: true }));
}

// ---------- Fila do Roteiro (Uninter): aula terminou ----------
function finalizarAula(aulaTab) {
  chrome.storage.local.get('auxUninter').then(({ auxUninter: u }) => {
    if (u && u.ativo && u.atual != null) {
      if (!u.feitas.includes(u.atual)) u.feitas.push(u.atual);
      u.esperando = 0;
      chrome.storage.local.set({ auxUninter: u });
    }
    setTimeout(() => {
      if (aulaTab == null) return;
      if (u && aulaTab === u.roteiroTab) chrome.tabs.update(aulaTab, { url: u.roteiroUrl }).catch(() => {});
      else if (u && u.ativo) chrome.tabs.remove(aulaTab).catch(() => {}); // só fecha sozinho no modo "todas as aulas"
    }, 4000);
  });
}

// ---------- NotebookLM: acha todos os vídeos da aula (…-P01.mp4, -P02.mp4, …) ----------
async function existe(url) {
  try { const r = await fetch(url, { method: 'HEAD' }); return r.ok; } catch (e) { return false; }
}
async function acharVideos(urls) {
  const achados = [];
  for (const u of urls) {
    const m = u.match(/^(.*-P)(\d+)(\.mp4)$/i);
    if (!m) { if (!achados.includes(u)) achados.push(u); continue; }
    for (let i = 1; i <= 15; i++) {
      const v = m[1] + String(i).padStart(m[2].length, '0') + m[3];
      if (achados.includes(v)) continue;
      if (await existe(v)) achados.push(v); else if (i > 1) break;
    }
  }
  return achados;
}

// Clique "de verdade" (o NotebookLM só abre o envio de arquivos com clique de pessoa).
const depurando = new Set();
async function cliqueReal(tabId, x, y) {
  const alvo = { tabId };
  if (!depurando.has(tabId)) {
    try { await chrome.debugger.attach(alvo, '1.3'); } catch (e) { if (!/already attached/i.test(e.message)) throw e; }
    depurando.add(tabId);
  }
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await chrome.debugger.sendCommand(alvo, 'Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}
function soltarDepurador(tabId) {
  if (!depurando.has(tabId)) return;
  depurando.delete(tabId);
  chrome.debugger.detach({ tabId }).catch(() => {});
}
chrome.debugger.onDetach.addListener(src => depurando.delete(src.tabId));

// Histórico das últimas 400 ações (vai junto no diagnóstico 🔍): hora, lição (#/lessons/...) e o que fez.
let fila = Promise.resolve();
function registrar(texto, sender) {
  const hora = new Date().toLocaleTimeString('pt-BR');
  const onde = ((sender && sender.url) || '').replace(/^.*?(#\/lessons\/[^/?#]{0,12}).*$/, '$1').replace(/^https?:\/\/[^/]+/, '').slice(0, 60);
  const ver = chrome.runtime.getManifest().version;
  fila = fila.then(async () => {
    const { auxHistorico = [] } = await chrome.storage.local.get('auxHistorico');
    const ult = auxHistorico[auxHistorico.length - 1];
    if (ult && ult.endsWith(texto)) return; // não repete a mesma linha
    auxHistorico.push(`${hora} v${ver} ${onde} | ${texto}`);
    await chrome.storage.local.set({ auxHistorico: auxHistorico.slice(-400) });
  }).catch(() => {});
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (tabId == null) return;

  if (msg.cmd === 'log') { registrar(msg.text, sender); return; }
  if (msg.cmd === 'criarDoc') { abrirDoc(msg.titulo, msg.html, msg.texto); return; }

  if (msg.cmd === 'notebookJob') { // a aula manda o material; abrimos o NotebookLM
    (async () => {
      const videos = await acharVideos(msg.job.videos || []);
      const job = { ...msg.job, videos, aulaTab: tabId, quando: Date.now() };
      await chrome.storage.local.set({ auxNotebookJob: job });
      const t = await chrome.tabs.create({ url: 'https://notebook.google.com/', active: true });
      job.nbTab = t.id;
      await chrome.storage.local.set({ auxNotebookJob: job });
    })();
    return;
  }
  if (msg.cmd === 'souONotebook') {
    chrome.storage.local.get('auxNotebookJob').then(({ auxNotebookJob: j }) =>
      sendResponse(j && j.nbTab === tabId && Date.now() - j.quando < 60 * 60 * 1000 ? j : null));
    return true;
  }
  if (msg.cmd === 'cliqueReal') {
    cliqueReal(tabId, msg.x, msg.y).then(() => sendResponse({ ok: true }), e => sendResponse({ ok: false, erro: e.message }));
    return true;
  }
  if (msg.cmd === 'notebookPronto') { // resumo do NotebookLM pronto (ou falhou: usa o resumo simples)
    soltarDepurador(tabId);
    chrome.storage.local.get('auxNotebookJob').then(({ auxNotebookJob: j }) => {
      if (!j) return;
      chrome.storage.local.remove('auxNotebookJob');
      const html = msg.ok ? msg.html : j.htmlReserva;
      abrirDoc(j.titulo, html, msg.ok ? msg.texto : '');
      finalizarAula(j.aulaTab);
    });
    return;
  }
  if (msg.cmd === 'aulaPronta') { finalizarAula(tabId); return; }
  if (msg.cmd === 'abrirAba') { // Uninter: abre a aula numa aba nova (o site não consegue sem clique da pessoa)
    chrome.tabs.create({ url: msg.url, active: true });
    return;
  }
  if (msg.cmd === 'uninterIniciar') { // lembra qual aba é o Roteiro
    chrome.storage.local.set({ auxUninter: { ativo: true, feitas: [], falhas: [], esperando: 0, atual: null,
      roteiroTab: tabId, roteiroUrl: msg.url } });
    return;
  }
  if (msg.cmd === 'broadcast') {
    // Do painel para todos os quadros da aba (o quadro da aula decide se age).
    chrome.tabs.sendMessage(tabId, msg.payload);
  } else if (msg.cmd === 'status') {
    // Do quadro da aula para o painel (quadro principal = frameId 0).
    chrome.tabs.sendMessage(tabId, { cmd: 'status', text: msg.text, done: msg.done }, { frameId: 0 });
    registrar(msg.text, sender);
  } else if (msg.cmd === 'download') {
    chrome.storage.local.get('auxCurso').then(({ auxCurso }) => {
    // No modo curso inteiro, cada módulo vira uma subpasta do curso.
    const folder = 'AuxiliarAprendizado/' + (auxCurso && auxCurso.ativo && auxCurso.nome
      ? safeName(auxCurso.nome) + '/' + safeName(msg.course) : safeName(msg.course));
    for (const f of msg.files) {
      chrome.downloads.download({
        url: 'data:' + (f.type || 'text/plain') + ';charset=utf-8;base64,' + toBase64Utf8(f.content),
        filename: folder + '/' + f.name,
        conflictAction: 'overwrite',
        saveAs: false
      });
    }
    });
  }
  return false;
});
