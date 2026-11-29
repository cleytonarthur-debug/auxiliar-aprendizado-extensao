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
async function checkUpdate() {
  const sig = await signature();
  if (lastSig && sig !== lastSig) {
    const { auxCurso } = await chrome.storage.local.get('auxCurso');
    if (!auxCurso || !auxCurso.ativo) { chrome.runtime.reload(); return; }
  }
  lastSig = sig;
}
chrome.alarms && chrome.alarms.create('auxUpdate', { periodInMinutes: 0.5 });
chrome.alarms && chrome.alarms.onAlarm.addListener(a => { if (a.name === 'auxUpdate') checkUpdate(); });
checkUpdate();

// Clique no ícone dos óculos: mostra/esconde o painel na aba atual (qualquer site).
chrome.action.onClicked.addListener(tab => {
  if (tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { cmd: 'togglePanel' }, { frameId: 0 }).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (tabId == null) return;

  if (msg.cmd === 'criarDoc') {
    // Guarda o resumo e abre um Google Docs novo na conta logada no Chrome; o content script cola lá.
    chrome.storage.local.set({ auxDocPendente: { titulo: msg.titulo, html: msg.html, texto: msg.texto, quando: Date.now() } })
      .then(() => chrome.tabs.create({ url: 'https://docs.google.com/document/create', active: true }));
    return;
  }
  if (msg.cmd === 'abrirAba') { // Uninter: abre a aula numa aba nova (o site não consegue sem clique da pessoa)
    chrome.tabs.create({ url: msg.url, active: true });
    return;
  }
  if (msg.cmd === 'uninterIniciar') { // lembra qual aba é o Roteiro
    chrome.storage.local.set({ auxUninter: { ativo: true, feitas: [], falhas: [], esperando: 0, atual: null,
      roteiroTab: tabId, roteiroUrl: msg.url } });
    return;
  }
  if (msg.cmd === 'aulaPronta') { // a aula terminou de resumir: marca e fecha a aba da aula
    chrome.storage.local.get('auxUninter').then(({ auxUninter: u }) => {
      if (!u || !u.ativo || u.atual == null) return;
      if (!u.feitas.includes(u.atual)) u.feitas.push(u.atual);
      u.esperando = 0;
      chrome.storage.local.set({ auxUninter: u });
      setTimeout(() => {
        if (tabId !== u.roteiroTab) chrome.tabs.remove(tabId).catch(() => {});
        else chrome.tabs.update(tabId, { url: u.roteiroUrl }).catch(() => {});
      }, 4000);
    });
    return;
  }
  if (msg.cmd === 'broadcast') {
    // Do painel para todos os quadros da aba (o quadro da aula decide se age).
    chrome.tabs.sendMessage(tabId, msg.payload);
  } else if (msg.cmd === 'status') {
    // Do quadro da aula para o painel (quadro principal = frameId 0).
    chrome.tabs.sendMessage(tabId, { cmd: 'status', text: msg.text, done: msg.done }, { frameId: 0 });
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
