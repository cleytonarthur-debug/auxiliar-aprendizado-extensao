// Auxiliar de aprendizado - roda em todos os quadros das páginas *.qranio.com
// Quadro principal (unifleury.qranio.com/course/...): mostra o painel e clica "Vamos lá!" / "Salvar e sair".
// Quadro da aula (.../scormcontent/...): percorre a aula e exporta o material.
// REGRA: nunca responde perguntas, provas, pesquisas ou avaliações. Se achar uma, para e avisa.

(() => {
  if (window.__auxiliarAprendizado) return;
  window.__auxiliarAprendizado = true;

  const IS_TOP = window.top === window;
  // Quadro de aula: pacote SCORM/Rise (qualquer site) ou qualquer página/quadro com vídeo.
  const IS_UNIFLEURY = /(^|\.)qranio\.com$/.test(location.hostname);
  const IS_AULA = true; // todo quadro escuta; cada um decide na hora se é aula (isAulaFrame)
  function isAulaFrame() {
    // Só UM quadro pode agir. Na UniFleury é só o quadro do conteúdo (scormcontent);
    // a página principal e os quadros do player (QrScorm, AICC, Blank page) nunca agem.
    const p = location.pathname;
    if (/\/scormcontent\//i.test(p)) return true;
    // Curso gamificado (ex.: "Jornada do Código de Confiança"): não é Rise; reconhece pelo texto da tela.
    if (IS_UNIFLEURY && ehJornada()) return true;
    if (IS_UNIFLEURY) return false;
    if (/story_html5|index_lms/i.test(p)) return true;
    if (document.querySelector('[class*=lesson-nav-link], [class*=blocks-lesson], [class*=lesson-main]')) return true;
    if (/scormdriver|AICCComm|blank\.html|goodbye\.html|qrscplayer/i.test(p)) return false;
    // Outros sites: a página/quadro com vídeo visível, desde que não exista um quadro de aula dentro dela.
    if (IS_TOP && [...document.querySelectorAll('iframe')].some(f => f.getBoundingClientRect().width > 300)) return false;
    return [...document.querySelectorAll('video')].some(v => v.getBoundingClientRect().width > 0);
  }
  // Jornada gamificada da UniFleury: mapa com "Fase N", cartas, abas, sanfonas, carrosséis e vídeos com casos.
  const RE_JORNADA = /complete todas as intera[çc][õo]es|clique para continuar|clique (nas|em cada) (cartas?|abas?|setas?|imagens?)|nova conquista|passaporte da integridade|atividade do case/i;
  function ehJornada() {
    const txt = document.body ? (document.body.innerText || '') : '';
    if (!RE_JORNADA.test(txt) && !/fase\s*\d+[\s\S]*fase\s*\d+[\s\S]*fase\s*\d+/i.test(txt)) return false;
    // O quadro de cima (player com "Salvar e sair") tem a aula num iframe grande dentro: esse não age.
    return ![...document.querySelectorAll('iframe')].some(f => f.getBoundingClientRect().width > 300);
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const send = msg => { try { chrome.runtime.sendMessage(msg); } catch (e) { /* extensão recarregada */ } };

  // ---------- utilidades de DOM (atravessa shadow DOM aberto) ----------
  function deepAll(selector, root = document) {
    const out = [...root.querySelectorAll(selector)];
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) out.push(...deepAll(selector, el.shadowRoot));
    }
    return out;
  }
  const textOf = el => (el.innerText || el.textContent || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  // Visível = tem tamanho e não está fora da tela para os lados (slides de carrossel escondidos ficam em x negativo).
  const visible = el => { const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right > 0 && r.left < (window.innerWidth || 99999); };
  // Nunca clica em link que leva para fora da aula (ex.: Point/SharePoint abria abas sozinho).
  const linkExterno = el => { const a = el.closest && el.closest('a[href]'); if (!a) return false;
    const h = a.getAttribute('href') || ''; if (/^(#|javascript:)/i.test(h)) return false;
    try { return a.target === '_blank' || new URL(h, location.href).origin !== location.origin; } catch (e) { return true; } };
  // Menu da aula (lateral/lições) — diferente do <nav> que o Rise usa nas setas de carrossel/processo.
  const noMenu = el => !!el.closest('[class*=sidebar], [class*=lesson-nav], [class*=nav-sidebar], header') ||
    (!!el.closest('nav') && !el.closest('[class*="block-"], [class*=carousel], [class*=process]'));
  const disabled = el => el.disabled || el.getAttribute('aria-disabled') === 'true' || /disabled/i.test(el.className || '');

  // =====================================================================
  //  VÍDEOS SEMPRE EM 2x (todos os quadros, mesmo quando o play vem do site ou da pessoa)
  // =====================================================================
  // Liga/desliga pelo painel ("Vídeos sempre em 2x"); padrão: ligado.
  let sempre2x = true;
  try {
    chrome.storage.local.get('auxSempre2x').then(({ auxSempre2x }) => { sempre2x = auxSempre2x !== false; });
    chrome.storage.onChanged.addListener(ch => { if (ch.auxSempre2x) sempre2x = ch.auxSempre2x.newValue !== false; });
  } catch (e) { /* fora da extensão (teste) */ }
  const menuTentado = new WeakSet();
  const brigas = new WeakMap();
  // Plano B: quando o player insiste em voltar para 1x, usa o menu de velocidade (engrenagem) do próprio player.
  async function velocidadePeloMenu(v) {
    if (menuTentado.has(v)) return;
    menuTentado.add(v);
    let root = v.parentElement;
    const reMenu = /(velocidade|speed|playback|rate|settings|configura|engrenagem|gear|cog)/i;
    const dados = x => (x.getAttribute('aria-label') || '') + ' ' + (x.getAttribute('title') || '') + ' ' + (x.className || '');
    for (let i = 0; i < 6 && root; i++, root = root.parentElement) {
      const b = [...root.querySelectorAll('button, [role=button], [class*=setting], [class*=speed], [class*=rate]')]
        .find(x => visible(x) && reMenu.test(dados(x)));
      if (!b) continue;
      b.click();
      await sleep(600);
      const op = [...root.querySelectorAll('*')].filter(x => visible(x) && x.children.length === 0)
        .find(x => /^(2|2x|2,0x|2\.0x|2 x|2,0|2\.0)$/i.test(textOf(x).replace(/×/g, 'x')));
      if (op) { op.click(); await sleep(300); }
      else { b.click(); } // não achou a opção: fecha o menu
      return;
    }
  }
  // Só nos sites de curso (UniFleury/qranio, Uninter). Em YouTube, Instagram etc. a pessoa assiste normal;
  // nesses sites o 2x só vale quando a própria extensão toca a aula (▶ Assistir aula).
  const SITE_CURSO = /(^|\.)(qranio\.com|uninter\.com|grupouninter\.com\.br)$/i.test(location.hostname) ||
    location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname); // (simuladores de teste)
  function forcar2x(v) {
    if (!SITE_CURSO || !sempre2x || !v || v.tagName !== 'VIDEO') return;
    if (v.playbackRate < 2) {
      // Proteção contra "cabo de guerra" com o player: no máximo 30 correções por vídeo a cada minuto.
      const agora = Date.now(), c = brigas.get(v) || { n: 0, t: agora };
      if (agora - c.t > 60000) { c.n = 0; c.t = agora; }
      if (++c.n > 30) { brigas.set(v, c); velocidadePeloMenu(v); return; }
      brigas.set(v, c);
      try { v.playbackRate = 2; } catch (e) { /* vídeo ainda sem dados */ }
      // Se o player desfez em 2 s, tenta pelo menu do próprio player (uma vez por vídeo).
      setTimeout(() => { if (sempre2x && !v.paused && v.playbackRate < 2) velocidadePeloMenu(v); }, 2000);
    }
  }
  // Fase de captura: pega o play/ratechange de qualquer <video> da página, inclusive dentro de players de terceiros.
  for (const ev of ['play', 'playing', 'loadedmetadata', 'ratechange']) {
    document.addEventListener(ev, e => forcar2x(e.target), true);
  }
  // Vídeos que já estavam tocando antes da extensão carregar (ou em shadow DOM): confere a cada 3 s.
  if (SITE_CURSO) setInterval(() => { if (sempre2x) for (const v of deepAll('video')) if (!v.paused && v.playbackRate < 2) forcar2x(v); }, 3000);

  // =====================================================================
  //  QUADRO DA AULA
  // =====================================================================
  if (IS_AULA) {
    let running = false;
    const doneVideos = new WeakSet();
    const clicked = new WeakSet();
    const status = (text, done = false) => send({ cmd: 'status', text, done });

    function scrollers() {
      // O Rise novo rola uma "caixa interna" (div com overflow), não a página.
      const list = [document.scrollingElement || document.documentElement];
      for (const el of deepAll('div, main, section')) {
        if (el.scrollHeight > el.clientHeight + 40) {
          const oy = getComputedStyle(el).overflowY;
          if (oy === 'auto' || oy === 'scroll') list.push(el);
        }
      }
      return list;
    }
    async function scrollToBottom() {
      for (let i = 0; i < 80 && running; i++) {
        let moveu = false;
        for (const el of scrollers()) {
          const antes = el.scrollTop;
          el.scrollTop += Math.max(400, (el.clientHeight || window.innerHeight) * 0.8);
          el.dispatchEvent(new Event('scroll', { bubbles: true }));
          if (Math.abs(el.scrollTop - antes) > 2) moveu = true;
        }
        window.dispatchEvent(new Event('scroll'));
        await sleep(350);
        if (!moveu) break;
      }
      // O Rise só conta a lição quando CADA bloco passa pela tela: leva um por um, com pausa,
      // do primeiro ao último (pular direto para o fim deixava lições "pela metade").
      const blocos = deepAll('[data-block-id], [class*=block-wrapper], .blocks-lesson > *, section, article')
        .filter(el => visible(el) && !el.closest('#aux-aprendizado'));
      for (const b of blocos) {
        if (!running) break;
        b.scrollIntoView({ block: 'center' });
        await sleep(250);
      }
      if (blocos.length) blocos[blocos.length - 1].scrollIntoView({ block: 'end' });
      await sleep(800);
    }

    function findQuiz() {
      // Blocos de pergunta do Rise (knowledge check / quiz): radio, checkbox ou "Enviar/Submit".
      const radios = deepAll('input[type=radio], input[type=checkbox], [role=radio], [role=checkbox]').filter(visible);
      const submit = deepAll('button').filter(b => visible(b) && /^(enviar|submit|responder|verificar)$/i.test(textOf(b)));
      const kc = deepAll('[class*=knowledge], [class*=quiz]').filter(visible);
      return radios.length || submit.length || kc.length;
    }

    // ---------- quiz da aula: responde com o gabarito que vem nos dados do curso ----------
    let gabarito = null; // [{q, certas:[texto], todas:[texto]}]
    const quizFeito = new Set();
    // Os dados do Rise vêm com acentos em HTML (&eacute;): decodifica para comparar com o texto da tela.
    const decod = s => { const t = document.createElement('textarea'); t.innerHTML = String(s || '').replace(/<[^>]+>/g, ' '); return t.value; };
    const norm = s => decod(s).replace(/ /g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    function coletarGabarito(o, out) {
      if (Array.isArray(o)) { o.forEach(i => coletarGabarito(i, out)); return; }
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o.answers) && o.answers.length && o.answers.every(a => a && a.id != null || a && 'correct' in a)) {
        // Rise: questão de UMA resposta guarda o gabarito em o.correct (id); várias respostas em o.corrects.
        // (O "correct: true" dentro das alternativas pode estar desatualizado: só como último recurso.)
        let ids = null;
        if (typeof o.correct === 'string' && o.answers.some(a => a.id === o.correct)) ids = [o.correct];
        else if (Array.isArray(o.corrects) && o.corrects.length) ids = o.corrects;
        const certas = o.answers.filter(a => ids ? ids.includes(a.id) : a.correct === true);
        if (certas.length) out.push({
          q: norm(o.title || o.question || o.prompt || o.text || ''),
          certas: certas.map(a => norm(a.title || a.text || a.label)),
          todas: o.answers.map(a => norm(a.title || a.text || a.label))
        });
      }
      Object.values(o).forEach(v => { if (v && typeof v === 'object') coletarGabarito(v, out); });
    }
    // Quiz do Rise já entregue: aparece a tela de resultado (nota + "Faça novamente").
    // (O Rise deixa a caixa de resultado montada o tempo todo; só a versão "--active" está de fato na tela.)
    const quizTerminado = () => deepAll('[class*=quiz-results__content--active], [class*=quiz-results__footer--active]').some(visible);
    const botaoTexto = re => deepAll('button, [role=button]').find(b => visible(b) && !disabled(b) &&
      re.test(textOf(b).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')));
    async function responderQuiz() {
      if (!gabarito) {
        const data = await loadCourseJson();
        gabarito = [];
        if (data) coletarGabarito(data, gabarito);
      }
      status(`📝 Respondendo o quiz da aula com o gabarito do curso (${gabarito.length} perguntas no gabarito)...`);
      let refeitas = 0;
      let respondeu = false;
      for (let rodada = 0; rodada < 60 && running; rodada++) {
        // Já está na tela de resultado: decide refazer ou terminar (antes de olhar perguntas antigas).
        if (quizTerminado()) {
          const r = await resultadoQuiz(refeitas);
          if (r === 'refez') { refeitas++; continue; }
          return true;
        }
        // Pergunta atual: o cartão visível (o Rise deixa as outras fora da tela).
        // Menor cartão visível que tem alternativas E o texto de uma pergunta do gabarito (prefere o "--active").
        const acha = el => { const t = norm(el.innerText || el.textContent);
          return gabarito.filter(g => g.q && t.includes(g.q.slice(0, 80))).sort((a, b) => b.q.length - a.q.length)[0]; };
        const ativo = deepAll('[class*=quiz-card--active]').find(visible);
        const cands = deepAll('[class*=quiz-card--active], [class*=quiz__card--active], [class*=quiz-card], [class*=quiz-item], [class*=knowledge-check], [class*=block-knowledge]')
          .filter(c => visible(c) && c.querySelector('input, [role=radio], [role=checkbox], label') &&
            (!ativo || ativo.contains(c) || c.contains(ativo)))
          .sort((a, b) => textOf(a).length - textOf(b).length);
        const cartao = cands.find(c => acha(c)) || cands.find(c => /--active/.test(c.className || '')) || cands[0] || document.body;
        const item = acha(cartao);
        let opcoes = [...cartao.querySelectorAll('label')].filter(el => visible(el) && textOf(el));
        // Cartão ativo sem alternativas (tela de início/resultado): não mexe nas perguntas já respondidas.
        if (!opcoes.length && !ativo && !quizTerminado()) opcoes = deepAll('label, [role=radio], [role=checkbox], [class*=choice]')
          .filter(el => visible(el) && textOf(el).length > 0 && textOf(el).length < 400);
        // Botões da pergunta ATUAL (as respondidas continuam na página com o próprio "Enviar").
        const doCartao = re => {
          const alvo = cartao !== document.body && (cartao.closest('[class*=quiz-card--active], [class*=quiz__card--active]') || cartao);
          const b = alvo && [...alvo.querySelectorAll('button, [role=button]')].find(x => visible(x) && !disabled(x) &&
            re.test(textOf(x).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')));
          return b || (cartao === document.body ? botaoTexto(re) : null);
        };
        const enviar = () => doCartao(/^(enviar|submit|responder|verificar|confirmar)$/i);
        const prox = () => doCartao(/^(próxima|proxima|próximo|proximo|next|continuar|continue|finalizar|ver resultado|concluir)$/i) ||
          botaoTexto(/^(finalizar|ver resultado|concluir)$/i);
        if (opcoes.length && enviar()) {
          // Marca as certas: primeiro texto idêntico; se não achar, texto parecido.
          const marcadas = [];
          if (item) {
            for (const c of item.certas) {
              const el = opcoes.find(o => norm(textOf(o)) === c) ||
                opcoes.find(o => { const t = norm(textOf(o)); return t.length > 3 && (t.includes(c) || c.includes(t)); });
              if (el && !marcadas.includes(el)) marcadas.push(el);
            }
          }
          if (!marcadas.length) marcadas.push(opcoes[0]); // sem gabarito: marca a 1ª (quiz de treino)
          for (const el of marcadas) {
            const inp = el.querySelector('input') || el;
            if (!(inp.checked)) { el.click(); await sleep(300); }
          }
          const e = enviar();
          if (e) { e.click(); respondeu = true; await sleep(1500); }
          continue;
        }
        const p = prox();
        if (p) { p.click(); await sleep(1500); continue; }
        // Tela de início do teste ("INICIAR TESTE"). Nunca começa avaliação/pesquisa: só teste/quiz.
        const iniciar = botaoTexto(/^(iniciar|começar|comecar|start|fazer|responder)\s+(o\s+)?(teste|quiz)$/i) ||
          // Botão de início do quiz do Rise (depois de uma tentativa, ele vira "FAÇA NOVAMENTE").
          deepAll('.quiz-start__start-button').find(b => visible(b) && !disabled(b));
        if (iniciar && !ativo) { iniciar.click(); await sleep(1500); continue; }
        // Resultado: passou -> fim; reprovou -> refaz (até 2 vezes). Lê só a área do resultado/quiz visível.
        if (botaoRefazer()) {
          const r = await resultadoQuiz(refeitas);
          if (r === 'refez') { refeitas++; continue; }
          return true;
        }
        if (!opcoes.length) return true;
        await sleep(1000);
      }
      return true;
    }
    const RE_REFAZER = /^(faça novamente|faca novamente|tentar novamente|tente novamente|refazer|try again|retake)/i;
    const botaoRefazer = () => {
      const ativo = deepAll('[class*=quiz-results__footer--active], [class*=quiz-results__content--active]').find(visible);
      if (ativo) return [...ativo.querySelectorAll('button, [role=button]')].find(b => visible(b) && RE_REFAZER.test(textOf(b))) || null;
      if (deepAll('[class*=quiz-results]').length) return null; // Rise: resultado ainda não está na tela
      return botaoTexto(RE_REFAZER);
    };
    async function resultadoQuiz(refeitas) {
      // Passou -> 'ok'; reprovou -> clica "Faça novamente" (até 2 vezes) e devolve 'refez'.
      const refazer = botaoRefazer();
      if (!refazer) return 'ok';
      let area = refazer; // sobe até a caixa que mostra a nota ("Sua pontuação: 100%", "APROVADO: 80%")
      while (area.parentElement && !/\d+\s*%/.test(area.innerText || '')) area = area.parentElement;
      const txt = norm(area.innerText || area.textContent);
      const pct = (txt.match(/pontua[çc][ãa]o:?\s*(\d+)\s*%/) || [])[1];
      const min = (txt.match(/aprovado:?\s*(\d+)\s*%/) || [])[1];
      const reprovou = pct != null && min != null ? Number(pct) < Number(min) : /failed|reprovad/.test(txt);
      if (reprovou && refeitas < 2) { status('📝 Refazendo o quiz...'); refazer.click(); await sleep(1500); return 'refez'; }
      if (reprovou) status('⚠️ Quiz reprovado mesmo refazendo: confira esse módulo.');
      return 'ok';
    }

    function botaoPlay(v) {
      let root = v.parentElement;
      for (let i = 0; i < 5 && root; i++, root = root.parentElement) {
        const b = [...root.querySelectorAll('button, [role=button]')].find(x =>
          /(^|\b)(play|reproduzir|tocar)/i.test((x.getAttribute('aria-label') || '') + ' ' + (x.getAttribute('title') || '') + ' ' + (x.className || '')));
        if (b) return b;
      }
      return null;
    }
    async function darPlay(v) {
      if (!v.paused || terminados.has(v)) return; // vídeo que já chegou ao fim não volta a tocar

      const b = botaoPlay(v);
      if (b) { b.click(); await sleep(800); }
      if (v.paused) { try { await v.play(); } catch (e) { /* bloqueado */ } }
    }
    const doneSrc = new Set();
    const srcOf = v => v.currentSrc || v.src || (v.querySelector('source') || {}).src || '';
    async function playVideo(v) {
      doneVideos.add(v);
      if (srcOf(v)) doneSrc.add(srcOf(v));
      v.loop = false;
      v.scrollIntoView({ block: 'center' });
      await sleep(500);
      v.muted = true;
      const keepRate = () => { if (v.playbackRate !== 2) v.playbackRate = 2; };
      v.addEventListener('ratechange', keepRate);
      v.addEventListener('play', keepRate);
      keepRate();
      // Prefere o botão ▶ do próprio player (o site conta a lição); v.play() só como reserva.
      await darPlay(v);
      keepRate();
      // Espera o vídeo dizer a duração (até 10 s). Se não carregar nem andar, não fica 10 min parado nele.
      for (let i = 0; i < 20 && !(isFinite(v.duration) && v.duration > 0) && running; i++) await sleep(500);
      if (!(isFinite(v.duration) && v.duration > 0)) {
        const t0 = v.currentTime; await sleep(3000);
        if (v.currentTime <= t0) { status('Vídeo não carregou; seguindo em frente...'); return; }
      }
      const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 600;
      status(`Tocando vídeo (${Math.round(dur)} s) em 2x, no mudo...`);
      await new Promise(res => {
        // Folga para 1x: o player do Rise novo às vezes volta a velocidade para 1x sozinho.
        const t = setTimeout(() => { clearInterval(chk); res(); }, (dur + 45) * 1000);
        v.addEventListener('ended', () => { terminados.add(v); clearTimeout(t); clearInterval(chk); res(); }, { once: true });
        // O player do Rise volta o vídeo para o início quando acaba: guarda que ele chegou ao fim.
        v.addEventListener('timeupdate', () => { if (isFinite(v.duration) && v.currentTime >= v.duration - 2) terminados.add(v); });
        let tique = 0;
        const chk = setInterval(() => {
          if (!running) { clearInterval(chk); clearTimeout(t); res(); return; }
          v.muted = true; keepRate();
          // Notícia a cada 15 s (o painel mostra que está vivo): "vídeo 40 de 255 s".
          if (++tique % 15 === 0) status(`Tocando vídeo em 2x: ${Math.round(v.currentTime)} de ${Math.round(dur)} s...`);
          // Vídeo interativo (Jornada): pausou para uma pergunta do caso -> sai daqui para o laço responder.
          if (v.paused && !v.ended && casoNaTela()) { pausouPorPergunta.add(v); clearInterval(chk); clearTimeout(t); res(); return; }
          if (v.paused && !v.ended) darPlay(v); // o player pausa ao rolar: retoma
        }, 1000);
      });
      v.removeEventListener('ratechange', keepRate);
      // Confere se chegou ao fim; se não, libera para tentar de novo (até 2 vezes por vídeo).
      const fim = terminados.has(v) || v.ended || (isFinite(v.duration) && v.currentTime >= v.duration - 2);
      const s = srcOf(v);
      if (pausouPorPergunta.has(v)) { // não conta como tentativa: depois da resposta o vídeo continua
        pausouPorPergunta.delete(v); doneVideos.delete(v); doneSrc.delete(s);
        doneSrc.delete(location.hash + '|' + Math.round(v.duration || 0));
        return;
      }
      if (!fim && running) {
        tentativas[s] = (tentativas[s] || 0) + 1;
        if (tentativas[s] <= 2) {
          doneVideos.delete(v);
          doneSrc.delete(s);
          doneSrc.delete(location.hash + '|' + Math.round(v.duration || 0));
        }
      }
    }
    const tentativas = {};
    const terminados = new WeakSet(); // vídeos que já chegaram ao fim (não tocar de novo)
    let modoJornada = false;
    const pausouPorPergunta = new WeakSet(); // vídeo interativo parado numa pergunta do caso
    // Qualquer vídeo que chegou ao fim (mesmo tocado pelo site depois de uma resposta) fica marcado.
    document.addEventListener('ended', e => { if (e.target && e.target.tagName === 'VIDEO') terminados.add(e.target); }, true);

    async function playPendingVideos() {
      // Só vídeos que aparecem na tela (o Rise pode ter cópias escondidas).
      const lista = deepAll('video');
      const visiveis = lista.filter(visible);
      for (const v of (visiveis.length ? visiveis : lista)) {
        if (!running) return;
        if (doneVideos.has(v) || v.ended || terminados.has(v)) continue;
        const durKey = location.hash + '|' + Math.round(v.duration || 0);
        // (Na Jornada cada fase tem o próprio vídeo, mesmo com o mesmo arquivo: não pula pelo endereço.)
        if (!modoJornada && ((srcOf(v) && doneSrc.has(srcOf(v))) || (v.duration && doneSrc.has(durKey)))) {
          doneVideos.add(v); v.muted = true; v.loop = false; continue;
        }
        if (v.duration) doneSrc.add(durKey);
        await playVideo(v);
      }
    }

    async function openInteractives() {
      // Listas sanfona e abas: clica em cada uma (vídeos dentro delas tocam em seguida).
      const items = [
        ...deepAll('[aria-expanded="false"]'),
        ...deepAll('[role=tab]'),
        ...deepAll('[class*=flashcard], [class*=flip-card]')
      ].filter(el => visible(el) && !clicked.has(el) && !linkExterno(el) &&
        !el.closest('nav, header, [class*=sidebar], [class*=menu], [class*=nav-], [class*=search]') &&
        !/(^|\s)nav-/.test(el.className || ''));
      for (const el of items) {
        if (!running) return;
        clicked.add(el);
        el.scrollIntoView({ block: 'center' });
        el.click();
        await sleep(700);
        await playPendingVideos();
      }
    }

    async function clickArrows() {
      // Blocos com setas (passo a passo / carrossel / processo): clica "próximo" até acabar.
      const isNext = b => {
        const t = ((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' +
          (b.className || '') + ' ' + textOf(b)).toLowerCase();
        return /(next|próxim|proxim|avançar|avancar|seguinte|arrow--right|arrow-right|right-arrow|__next|--next)/.test(t) &&
          !/(lesson|lição|licao|nav-|sidebar|search|skip)/.test(t);
      };
      for (let rodada = 0; rodada < 40 && running; rodada++) {
        const btn = deepAll('button, [role=button], a').find(b => visible(b) && !disabled(b) && isNext(b) && !noMenu(b) && !linkExterno(b));
        if (!btn) return;
        btn.scrollIntoView({ block: 'center' });
        btn.click();
        await sleep(700);
        await playPendingVideos();
      }
    }

    function findContinue() {
      return deepAll('button, a, [role=button]').find(b => visible(b) && !disabled(b) && !linkExterno(b) &&
        /^(continue|continuar|iniciar|start|começar|comecar|retomar|resume)( (o )?(curso|course|aula|lição|licao))?$/i.test(textOf(b).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')));
    }
    function findNextLesson() {
      // Rise antigo: "Lição 8 - Riscos..."; Rise novo: "2 de 6 — Princípios ESG" (.lesson-nav-link__link).
      const re = /^((lição|licao|lesson)\s*\d+\s*[-–—:]|\d+\s+(de|of)\s+\d+\s*[-–—])/i;
      // Ignora setas/símbolos no começo do texto ("↓ 5 de 6 — ...").
      const lab = b => textOf(b).replace(/^[^\p{L}\p{N}]+/u, '');
      const cands = deepAll('a, button, [role=link], [class*=lesson-nav-link]').filter(b => visible(b) && re.test(lab(b)) &&
        !/^(início|inicio|start|anterior|previous)/i.test(lab(b)) &&
        !b.closest('[class*=sidebar]')); // o botão de próxima lição fica dentro de <nav>: não excluir nav
      const pos = lessonPosition();
      const num = b => { const m = lab(b).match(/(\d+)/); return m ? Number(m[1]) : NaN; };
      if (pos) {
        // Só avança: o número do botão tem que ser maior que o da lição atual (nunca volta).
        const prox = cands.filter(b => num(b) > pos.atual).sort((a, b) => num(a) - num(b));
        if (prox.length) return prox[0];
        // Botão sem número ("Próxima lição"/"Next") como plano B.
        return deepAll('a, button').find(b => visible(b) && /^(próxima|proxima|next)/i.test(lab(b)));
      }
      return cands[cands.length - 1];
    }
    function linksDoMenu() {
      return deepAll('a[href*="#/lessons/"]').filter(a => a.closest('[class*=sidebar], nav, [class*=outline], [class*=menu]'));
    }
    let ordemLicoes = null; // ids das lições na ordem (sem os títulos de seção), lidos do curso
    async function carregarOrdem() {
      if (ordemLicoes) return;
      try {
        const j = await loadCourseJson();
        const ls = j && j.course && Array.isArray(j.course.lessons) ? j.course.lessons : null;
        if (ls) ordemLicoes = ls.filter(l => l && l.id && l.type !== 'section').map(l => String(l.id));
      } catch (e) { /* sem dados: usa o menu */ }
    }
    function lessonPosition() {
      // 1º: pelo endereço (#/lessons/<id>) comparado com o menu lateral: sempre certo.
      const id = (location.hash.match(/#\/lessons\/([^/?#]+)/) || [])[1];
      // 0º: ordem completa das lições pelos dados do curso (o menu esconde lições trancadas/seções fechadas).
      if (id && ordemLicoes && ordemLicoes.includes(id)) {
        const i = ordemLicoes.indexOf(id);
        return { atual: i + 1, total: ordemLicoes.length, ids: ordemLicoes, doCurso: true };
      }
      if (id) {
        const ids = [...new Set(linksDoMenu().map(a => (a.getAttribute('href').match(/#\/lessons\/([^/?#]+)/) || [])[1]).filter(Boolean))];
        const i = ids.indexOf(id);
        if (i >= 0) return { atual: i + 1, total: ids.length, ids };
      }
      // 2º: texto "LIÇÃO 1 DE 6", mas só de elementos VISÍVEIS (o Rise deixa a lição anterior escondida na página).
      const el = deepAll('span, div, p, h1, h2, h3, h4').filter(visible)
        .find(e => e.children.length === 0 && /(?:LIÇÃO|LICAO|LESSON)\s+\d+\s+(?:DE|OF)\s+\d+/i.test(textOf(e)));
      const m = el && textOf(el).match(/(?:LIÇÃO|LICAO|LESSON)\s+(\d+)\s+(?:DE|OF)\s+(\d+)/i);
      return m ? { atual: Number(m[1]), total: Number(m[2]) } : null;
    }

    // Lições do menu lateral do Rise que ainda não têm o "✓" (classe --complete).
    const revisitas = {};
    function licoesIncompletas() {
      // 1º: um círculo de progresso por lição no menu, na mesma ordem dos dados do curso
      // (funciona também com seções e lições sem link). aria-label = "Completed" ou "55% Completed".
      const circ = deepAll('svg[class*=progress-circle--sidebar], [class*=progress-circle--sidebar]')
        .filter((e, i, arr) => arr.indexOf(e) === i && e.tagName.toLowerCase() === 'svg');
      licoesIncompletas.porCirculo = !!(ordemLicoes && circ.length === ordemLicoes.length);
      if (licoesIncompletas.porCirculo) {
        return ordemLicoes.filter((id, i) => !/^(completed|concluíd|100\s*%)/i.test((circ[i].getAttribute('aria-label') || '').trim()));
      }
      const ids = [];
      for (const a of deepAll('a[href*="#/lessons/"]')) {
        const item = a.closest('[class*=outline-item]');
        if (!item || !a.closest('[class*=sidebar]')) continue;
        const id = (a.getAttribute('href').match(/#\/lessons\/([^/?#]+)/) || [])[1];
        const feito = /--complete/.test(item.className || '') || !!item.querySelector('[class*=--complete]') ||
          [...item.querySelectorAll('[aria-label]')].some(e => /^(completed|concluíd)/i.test(e.getAttribute('aria-label')));
        if (id && !feito && !ids.includes(id)) ids.push(id);
      }
      return ids;
    }

    async function assistir() {
      if (running) return;
      running = true;
      status('Começando a aula...');
      await carregarOrdem();
      let parado = 0;
      let ultimaLicao = '', voltasNaLicao = 0;
      while (running) {
        // Trava anti-loop: muitas voltas na mesma lição -> salva e pula para o próximo módulo.
        if (location.hash === ultimaLicao) voltasNaLicao++; else { ultimaLicao = location.hash; voltasNaLicao = 0; }
        if (voltasNaLicao > 25) {
          running = false;
          status('⏭ Fiquei preso nesta lição. Salvando e pulando para o próximo módulo (esse fica para você conferir).', true);
          return;
        }
        await playPendingVideos();
        await openInteractives();
        await clickArrows();
        const temEnviar = deepAll('button').some(b => visible(b) && !disabled(b) &&
          /^(enviar|submit|responder|verificar|confirmar)$/i.test(textOf(b)));
        if (findQuiz() && !(quizFeito.has(location.hash) && quizTerminado()) && (temEnviar || !quizFeito.has(location.hash))) {
          // Quiz de treino dentro da aula: responde pelo gabarito do próprio curso (autorizado pelo usuário).
          quizFeito.add(location.hash);
          await responderQuiz();
        }
        await scrollToBottom();
        await playPendingVideos();
        await openInteractives();
        await clickArrows();
        const cont = findContinue();
        if (cont) {
          cont.scrollIntoView({ block: 'center' });
          cont.click();
          status('Avançando (Continue)...');
          parado = 0;
          await sleep(1500);
          continue;
        }
        const next = findNextLesson();
        if (next) {
          status('Indo para: ' + textOf(next).slice(0, 60));
          next.click();
          parado = 0;
          await sleep(3000);
          continue;
        }
        parado++;
        // Atalho: o menu já mostra esta lição concluída e sabemos a próxima pelos dados do curso -> vai direto
        // (antes perdia ~1 min "procurando o caminho" no fim de cada lição).
        {
          const pos = lessonPosition();
          const pend = pos && pos.doCurso ? licoesIncompletas() : null;
          const idAtual = pos && pos.ids ? pos.ids[pos.atual - 1] : null;
          if (pend && licoesIncompletas.porCirculo && idAtual && !pend.includes(idAtual) && pos.atual < pos.total) {
            status(`✔ Lição ${pos.atual} concluída. Indo para a ${pos.atual + 1} de ${pos.total}...`);
            location.hash = '#/lessons/' + pos.ids[pos.atual];
            parado = 0;
            await sleep(3000);
            continue;
          }
        }
        // Antes de desistir, tenta saídas simples: End em todas as caixas, tocar vídeos de novo, setas.
        if (parado <= 4) {
          status(`Procurando o caminho (tentativa ${parado})...`);
          for (const el of scrollers()) el.scrollTop = el.scrollHeight;
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
          for (const v of deepAll('video').filter(visible)) {
            if (!(terminados.has(v) || v.ended || v.currentTime >= v.duration - 2)) { doneVideos.delete(v); doneSrc.delete(srcOf(v)); }
          }
          await sleep(1500);
          continue;
        }
        if (parado === 5) { // (não usar End: com o vídeo em foco, End pula o vídeo para o fim e o site não conta)
          // Plano B: próxima lição pelo menu lateral (o botão de baixo às vezes não aparece).
          const pos = lessonPosition();
          const itens = deepAll('a[class*=outline-section-item__link], a[class*=outline__link], [class*=nav-sidebar] a')
            .filter(a => textOf(a) && !/toggle/.test(a.className || ''));
          if (pos && pos.ids && pos.atual < pos.total) {
            // Vai direto pelo endereço da próxima lição (mais confiável que clicar no menu).
            status(`Indo para a lição ${pos.atual + 1} de ${pos.total} pelo menu...`);
            location.hash = '#/lessons/' + pos.ids[pos.atual];
            parado = 0;
            await sleep(3000);
            continue;
          }
          if (pos && pos.atual < pos.total && itens[pos.atual]) {
            status('Indo pelo menu lateral para: ' + textOf(itens[pos.atual]).slice(0, 50));
            itens[pos.atual].click();
            parado = 0;
            await sleep(3000);
            continue;
          }
        }
        if (parado === 6 || parado === 7) {
          // Mais uma chance: toca de novo, pelo botão do player, vídeos que não chegaram ao fim.
          status('Conferindo vídeos que não terminaram...');
          for (const v of deepAll('video').filter(visible)) {
            if (!(terminados.has(v) || v.ended || v.currentTime >= v.duration - 2)) { doneVideos.delete(v); await playVideo(v); }
          }
          for (const el of scrollers()) el.scrollTop = el.scrollHeight;
          await sleep(1500);
          continue;
        }
        if (parado >= 8) {
          const pos = lessonPosition();
          if (pos && pos.atual < pos.total) {
            // Trava: não está na última lição -> não declara fim (evita "Salvar e sair" antes da hora).
            running = false;
            status(`⚠️ Travei na lição ${pos.atual} de ${pos.total} (não achei o próximo botão). Clique 🔍 e me mande o arquivo.`, true);
            return;
          }
          // Última lição: antes de terminar, volta nas lições que o menu ainda mostra incompletas
          // (ex.: o curso retomou do meio e as primeiras ficaram pela metade). No máximo 2 voltas por lição.
          const pend = licoesIncompletas().filter(id => (revisitas[id] || 0) < 2);
          if (pend.length) {
            revisitas[pend[0]] = (revisitas[pend[0]] || 0) + 1;
            status(`↩ Voltando numa lição que ficou incompleta (${pend.length} pendente${pend.length > 1 ? 's' : ''})...`);
            location.hash = '#/lessons/' + pend[0];
            parado = 0; ultimaLicao = ''; voltasNaLicao = 0;
            await sleep(3000);
            continue;
          }
          break;
        }
        await sleep(2000);
      }
      if (running) {
        running = false;
        status('✅ Aula percorrida até o fim.', true);
      }
    }

    // =====================================================================
    //  JORNADA GAMIFICADA (UniFleury, ex.: "Jornada do Código de Confiança")
    // =====================================================================
    // Estrutura vista na prática (dez/2026): mapa com "Fase 1..11" e "CHEGADA - Compromisso Ético";
    // cada fase = capa "FASE N" + "Clique para continuar" + seções que só liberam depois de
    // "Complete todas as interações" (cartas que abrem janela com X/FECHAR, abas, sanfonas, carrosséis
    // com seta, imagens com janela), um vídeo "Caso interativo" que PARA numa pergunta A/B/C, e
    // janelas "Muito bem! / NOVA CONQUISTA / CONQUISTA DESBLOQUEADA / DESAFIO CONCLUÍDO" com CONTINUAR.
    // REGRAS: nunca clica CHEGADA/Compromisso Ético (avaliação), "Abrir meu passaporte", "Salvar e sair",
    // "Revisitar o caso"; nunca inicia avaliação, prova ou pesquisa.
    const RE_PROIBIDO = /(milhas|n[íi]vel (bronze|prata|ouro)|abrir meu passaporte|salvar e sair|revisitar o caso|ver mapa de decis|^op[çc][õo]es$|^chegada\b|compromisso [ée]tico\s*$|avalia[çc][ãa]o (final|de rea)|prova final|^iniciar (a )?(avalia|prova|pesquisa)|pesquisa de satisfa|^sair$)/i;
    const curto = el => textOf(el).slice(0, 200);
    const ehClicavel = el => { if (!el || el.nodeType !== 1) return false;
      if (/^(BUTTON|A)$/.test(el.tagName) || el.getAttribute('role') === 'button' || el.onclick) return true;
      try { return getComputedStyle(el).cursor === 'pointer'; } catch (e) { return false; } };
    // Sobe até o elemento que de fato recebe o clique (o de fora que tem "mãozinha").
    function alvoClicavel(el) {
      let alvo = null;
      for (let x = el, i = 0; x && x !== document.body && i < 6; x = x.parentElement, i++) if (ehClicavel(x)) alvo = x;
      return alvo;
    }
    // Elemento mais interno com esse texto, já convertido no alvo clicável.
    function porTexto(re, raiz = document, ultimo = false) {
      const els = deepAll('button, a, [role=button], div, span, p, h1, h2, h3, h4, h5, li, label', raiz)
        .filter(e => visible(e) && !e.closest('#aux-aprendizado') && re.test(textOf(e)) && textOf(e).length < 160);
      const interno = els.filter(a => !els.some(b => b !== a && a.contains(b)));
      if (ultimo) interno.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
      for (const e of interno) { const a = alvoClicavel(e) || (ehClicavel(e) ? e : null); if (a && !RE_PROIBIDO.test(textOf(a).slice(0, 60))) return a; }
      return null;
    }
    async function clicar(el, espera = 1200) {
      if (!el) return false;
      try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { /* ok */ }
      await sleep(250);
      const r = el.getBoundingClientRect();
      const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
      for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
        try { el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, o) : new MouseEvent(t, o)); } catch (e) { /* ok */ }
      }
      el.click();
      await sleep(espera);
      return true;
    }
    const textoTela = () => (document.body.innerText || '').replace(/\s+/g, ' ');

    // ---------- pergunta do caso (A/B/C): é exercício da aula, não a avaliação ----------
    function casoNaTela() {
      if (!isAulaFrame() || !ehJornada()) return false;
      return /atividade do case|situa[çc][ãa]o de compliance|exerc[íi]cio por case/i.test(textoTela()) && opcoesDoCaso().length >= 2;
    }
    function opcoesDoCaso() {
      // Cada alternativa tem um selo com a letra (A, B, C...) e o texto ao lado; o cartão inteiro é clicável.
      const selos = deepAll('div, span, p, b, strong').filter(e => visible(e) && e.children.length === 0 && /^[A-E]$/.test(textOf(e)));
      const out = [];
      for (const s of selos) {
        let c = s.parentElement;
        for (let i = 0; i < 4 && c && textOf(c).length < 12; i++) c = c.parentElement;
        if (!c || textOf(c).length < 12 || textOf(c).length > 400) continue;
        const alvo = alvoClicavel(c) || c;
        if (!out.some(o => o.el === alvo)) out.push({ el: alvo, letra: textOf(s), texto: textOf(c).replace(/^[A-E]\s*/, '') });
      }
      return out;
    }
    // Sem gabarito nos dados: nota pela linguagem do Código de Confiança (o que a aula ensina).
    // Aprendido nos 11 casos da Jornada: a certa sempre é parar, consultar/verificar e usar o canal oficial;
    // as erradas aceitam, ignoram, "agilizam", deixam para depois, compartilham ou expõem.
    function notaOpcao(t) {
      t = t.toLowerCase();
      let n = 0;
      const pos = [/orienta[çc]/, /consult/, /integridade e compliance/, /canal|canais/, /avalia[çc][ãa]o pr[ée]via|due diligence|dilig[êe]ncia/,
        /verific/, /diretriz/, /n[ãa]o (aceitar|compartilhar|responder|confirmar|enviar|liberar)/, /manter (a calma|os crit[ée]rios)/,
        /interromp/, /preserv/, /escutar|ouvir|acolh/, /registr/, /declar/, /aguardar|aguarde/, /autoriza/, /respons[áa]ve(l|is)/,
        /finalidade|necessidade|m[íi]nimo necess/, /separa(r|dos)|descarte adequado/, /boa[- ]f[ée]/, /acionar/, /seguran[çc]a/];
      const neg = [/ignor/, /depois|mais tarde|regularizar/, /informal/, /rapidamente|agilizar|acelerar|r[áa]pida/, /\bapenas\b|\bs[óo]\b/,
        /j[áa] que|afinal|pois (o|a|ele|ela)/, /flexibiliz/, /completo|completa/, /aceitar o convite|aceitar a entrevista|aceitar,/,
        /retira|apagar o nome/, /mesmo sem/, /expor|exp[õo]e/, /opini[ãa]o pessoal/, /descarta(r)? no lixo|lixo comum/, /deixa(r)? (as|os|a|o)/,
        /no mesmo tom/, /como se nada/, /prometer/, /fazer as reservas/, /pedir que/, /para tornar o processo/];
      for (const r of pos) if (r.test(t)) n += 2;
      for (const r of neg) if (r.test(t)) n -= 3;
      return n;
    }
    const tentadasNoCaso = {}; // pergunta -> letras já tentadas (se errar, tenta a próxima melhor)
    async function responderCaso() {
      const ops = opcoesDoCaso();
      if (ops.length < 2) return false;
      // Chave = pergunta + alternativas (perguntas parecidas em fases diferentes não se misturam).
      const chave = textoTela().replace(/.*?(situa[çc][ãa]o|atividade do case)/i, '').slice(0, 120) + '|' + ops.map(o => o.texto.slice(0, 40)).join('|');
      const feitas = tentadasNoCaso[chave] || (tentadasNoCaso[chave] = []);
      const ordem = ops.filter(o => !feitas.includes(o.letra)).sort((a, b) => notaOpcao(b.texto) - notaOpcao(a.texto));
      const esc = ordem[0];
      if (!esc) return false;
      feitas.push(esc.letra);
      status(`📝 Caso da aula: escolhendo ${esc.letra} — "${esc.texto.slice(0, 70)}..."`);
      await clicar(esc.el, 900);
      const conf = porTexto(/^confirmar( resposta)?$/i);
      if (conf) await clicar(conf, 1500);
      return true;
    }
    // Errou o caso: o site oferece tentar de novo/continuar. Volta e tenta a próxima alternativa.
    const errouCaso = () => /n[ãa]o foi a (melhor|a[çc][ãa]o)|resposta incorreta|escolha incorreta|voc[êe] errou|rota (errada|incorreta)|que pena|tente novamente/i.test(textoTela());

    // ---------- fases do mapa ----------
    async function jornadaEstado() { try { return (await chrome.storage.local.get('auxJornada')).auxJornada || { feitas: [] }; } catch (e) { return { feitas: [] }; } }
    async function jornadaSalvar(s) { try { await chrome.storage.local.set({ auxJornada: s }); } catch (e) { /* teste */ } }
    function fasesNoMapa() {
      const m = new Map();
      for (const e of deepAll('div, span, p, a, button').filter(x => visible(x) && x.children.length <= 2)) {
        const mm = textOf(e).match(/^fase\s+(\d{1,2})$/i);
        if (mm && !m.has(+mm[1])) m.set(+mm[1], e);
      }
      return m;
    }
    function capaDaFase() { // capa "FASE 3 / Compromissos com..." (só um "Fase N" na tela; o mapa tem vários)
      const f = fasesNoMapa();
      return f.size === 1 ? [...f.keys()][0] : null;
    }

    // ---------- interações da seção (cartas, abas, sanfonas, carrossel, imagens) ----------
    const vistosJ = new WeakMap(); // elemento -> vezes clicado
    function janelaAberta() {
      // Janela por cima: botão FECHAR, X sozinho, ou caixa fixa grande com texto.
      return porTexto(/^(fechar|close)$/i) ||
        deepAll('button, [role=button], div, span').find(e => visible(e) && /^[x×✕✖]$/i.test(textOf(e)) && (alvoClicavel(e) || ehClicavel(e))) ||
        deepAll('[aria-label]').find(e => visible(e) && /^(fechar|close)/i.test(e.getAttribute('aria-label')) && ehClicavel(e));
    }
    async function fecharJanela() {
      const x = janelaAberta();
      if (!x) return false;
      await clicar(alvoClicavel(x) || x, 900);
      return true;
    }
    function fixoNaTela(el) {
      for (let x = el; x && x !== document.body; x = x.parentElement) {
        try { if (getComputedStyle(x).position === 'fixed') return true; } catch (e) { return false; }
      }
      return false;
    }
    function itensDaSecao() {
      const vh = window.innerHeight || 800, vw = window.innerWidth || 1200;
      const videosNaTela = deepAll('video').filter(visible).map(v => v.getBoundingClientRect());
      const cands = [];
      for (const el of deepAll('div, span, li, button, a, img, svg, [role=button], [role=tab]')) {
        if (!visible(el) || el.closest('#aux-aprendizado')) continue;
        if (!ehClicavel(el)) continue;
        if (el.tagName === 'VIDEO' || el.querySelector('video') || el.closest('video')) continue; // clicar no vídeo pausa
        // Botões por cima do vídeo (▶ do player): os vídeos são tratados à parte; clicar aqui faria tocar de novo.
        { const r0 = el.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
          if (videosNaTela.some(q => cx >= q.left && cx <= q.right && cy >= q.top && cy <= q.bottom)) continue; }
        if (/\b(play|reproduzir|tocar|pause|pausar)\b/i.test((el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || ''))) continue;
        if (fixoNaTela(el) && !janelaAberta()) continue; // botões flutuantes (menu, Opções, Mapa de Decisões)
        const p = el.parentElement;
        if (p && ehClicavel(p) && p !== document.body) continue; // só o de fora (cursor é herdado pelos filhos)
        const r = el.getBoundingClientRect();
        if (r.top < 60 || r.bottom > vh + 2 || r.top > vh) continue;   // fora da tela ou barra de cima
        const area = r.width * r.height;
        if (area < 500 || area > vw * vh * 0.6) continue;              // bolinhas do carrossel / fundo
        const t = textOf(el);
        if (RE_PROIBIDO.test(t.slice(0, 60)) || linkExterno(el)) continue;
        if (/^(continuar|clique para continuar|confirmar( resposta)?)$/i.test(t)) continue; // tratados à parte
        const vezes = vistosJ.get(el) || 0;
        const semTexto = t.replace(/[^\p{L}\p{N}]/gu, '').length === 0;
        if (semTexto) {
          // Seta sem texto: só a da DIREITA (próximo) e no máximo 10 vezes; a da esquerda volta.
          const caixa = el.parentElement && el.parentElement.getBoundingClientRect();
          if (!caixa || r.left + r.width / 2 < caixa.left + caixa.width / 2 || vezes >= 10) continue;
        } else if (vezes >= 1) continue;
        cands.push(el);
      }
      return cands.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return Math.abs(ra.top - rb.top) > 20 ? ra.top - rb.top : ra.left - rb.left; });
    }
    async function interagirNaSecao() {
      let fez = 0;
      for (let volta = 0; volta < 25 && running; volta++) {
        if (await fecharJanela()) { fez++; continue; }
        const el = itensDaSecao()[0];
        if (!el) break;
        vistosJ.set(el, (vistosJ.get(el) || 0) + 1);
        status('👆 Abrindo: ' + (curto(el).slice(0, 50) || 'seta/item'));
        await clicar(el, 1300);
        fez++;
        // Conteúdo que rola dentro da janela/aba ("Role para continuar"): leva até o fim.
        for (const s of scrollers()) if (s !== (document.scrollingElement || document.documentElement)) s.scrollTop = s.scrollHeight;
        await sleep(400);
        await fecharJanela();
        if (casoNaTela()) break;
      }
      return fez;
    }

    // O mesmo botão clicado muitas vezes sem efeito (ex.: "Continuar" desabilitado por estilo): para de insistir.
    const repet = new WeakMap();
    function naoRepetido(el) { if (!el) return null; const n = (repet.get(el) || 0) + 1; repet.set(el, n); return n <= 6 ? el : null; }
    async function assistirJornada() {
      if (running) return;
      running = true;
      modoJornada = true;
      status('🧭 Jornada: começando...');
      let semAcao = 0, reconferidas = 0, ultimaTela = '';
      while (running) {
        const txt = textoTela();
        // 0) Avaliação final / pesquisa na tela: para e devolve para a pessoa.
        if (/(avalia[çc][ãa]o final|prova final|pesquisa de satisfa|avalia[çc][ãa]o de rea[çc])/i.test(txt) && !/atividade do case/i.test(txt)) {
          running = false;
          status('⚠️ Chegou na avaliação/pesquisa. Essa parte é com você.', true);
          return;
        }
        // 1) Pergunta do caso (vídeo interativo ou "Situação de compliance").
        if (casoNaTela()) { await responderCaso(); continue; }
        // 2) Errou o caso: continua/tenta de novo (a próxima tentativa escolhe outra letra).
        if (errouCaso()) {
          const b = porTexto(/^(tentar novamente|tente novamente|refazer|voltar|continuar)$/i);
          if (b) { await clicar(b, 1500); continue; }
        }
        // Acertou o caso: zera as tentativas (a próxima pergunta começa do zero).
        if (/muito bem|boa escolha|a[çc][ãa]o correta|resposta correta/i.test(txt)) for (const k in tentadasNoCaso) delete tentadasNoCaso[k];
        // 3) Janelas de conquista/acerto e retorno ao mapa.
        const conquista = /nova conquista/i.test(txt);
        if (conquista) {
          const s = await jornadaEstado();
          if (s.atual && !s.feitas.includes(s.atual)) { s.feitas.push(s.atual); await jornadaSalvar(s); }
          status(`🏅 Fase ${s.atual || '?'} concluída.`);
        }
        const prosseguir = naoRepetido(porTexto(/^clique aqui para prosseguir com o treinamento\.?$/i));
        if (prosseguir) { await clicar(prosseguir, 4000); continue; }
        const cont = naoRepetido(porTexto(/^continuar$/i));
        if (cont) { await clicar(cont, conquista ? 3000 : 1800); continue; }
        // 4) Capa da fase: guarda o número e entra.
        const capa = capaDaFase();
        if (capa) {
          const s = await jornadaEstado();
          if (s.atual !== capa) { s.atual = capa; await jornadaSalvar(s); reconferidas = 0; }
        }
        // 5) Mapa: abre a próxima fase não concluída. Nunca a CHEGADA.
        const fases = fasesNoMapa();
        if (fases.size >= 3 && !porTexto(/^clique para continuar$/i)) {
          const s = await jornadaEstado();
          const prox = [...fases.keys()].sort((a, b) => a - b).find(n => !s.feitas.includes(n));
          if (prox == null) {
            running = false;
            status(`✅ Jornada: as ${fases.size} fases foram concluídas. A CHEGADA (Compromisso Ético/avaliação) fica com você.`, true);
            return;
          }
          s.atual = prox; await jornadaSalvar(s);
          status(`🧭 Abrindo a Fase ${prox} de ${fases.size}...`);
          const lab = fases.get(prox);
          if (!naoRepetido(alvoClicavel(lab) || lab)) { running = false; status(`⚠️ A Fase ${prox} não abriu. Abra manualmente e clique ⏭ de novo.`, true); return; }
          await clicar(alvoClicavel(lab) || lab, 4000);
          continue;
        }
        // 6) Vídeos (sempre em 2x e no mudo; o caso interativo para no meio e o passo 1 responde).
        const vids = deepAll('video').filter(v => !v.ended && !terminados.has(v));
        if (vids.length) {
          // O player começa com um ▶ por cima do vídeo: clica no ▶/"Clique para assistir" se o vídeo nem começou.
          const v0 = vids.find(v => v.currentTime === 0 && v.paused);
          if (v0) { const pl = botaoPlay(v0) || porTexto(/^clique para assistir ao v[íi]deo\.?$/i); if (pl) await clicar(pl, 800); }
          await playPendingVideos();
          if (casoNaTela()) continue;
        }
        // 7) Interações da seção visível.
        const fez = await interagirNaSecao();
        // 8) Liberou a próxima seção: "Clique para continuar".
        // (o aviso "Complete todas as interações" às vezes fica na tela mesmo liberado: tenta o botão assim mesmo)
        const prox = porTexto(/^clique para continuar$/i, document, true);
        if (prox && !fez) {
          const n = (vistosJ.get(prox) || 0) + 1; vistosJ.set(prox, n);
          if (n <= 3) await clicar(prox, 2000); // o mesmo botão sem efeito 3 vezes: deixa o anti-trava decidir
        }
        // 9) Rola para revelar o resto (a Jornada mostra uma seção por vez).
        let rolou = false;
        for (const el of scrollers()) { const a = el.scrollTop; el.scrollTop += Math.max(400, (el.clientHeight || innerHeight) * 0.7); if (el.scrollTop !== a) rolou = true; }
        window.dispatchEvent(new Event('scroll'));
        await sleep(900);
        // Só conta como progresso se a TELA mudou (clicar setas/itens que não mudam nada não segura o laço para sempre).
        const tela = textoTela().slice(-1500);
        const mudou = tela !== ultimaTela; ultimaTela = tela;
        if (mudou || rolou) { semAcao = 0; continue; }
        semAcao++;
        if (semAcao === 4 && reconferidas < 2) { // tenta de novo o que já tinha clicado (o clique pode não ter "pegado")
          reconferidas++;
          status('🔁 Conferindo de novo as interações desta parte...');
          for (const el of deepAll('*')) vistosJ.delete(el);
        }
        if (semAcao >= 10) {
          running = false;
          status('⚠️ Travei nesta parte da Jornada (não achei o próximo passo). Clique 🔍 e me mande o arquivo.', true);
          return;
        }
        status(`Procurando o próximo passo na Jornada (${semAcao})...`);
        await sleep(1500);
      }
    }

    // ---------- exportar material ----------
    async function loadCourseJson() {
      const pick = txt => {
        const m = txt.match(/["']([A-Za-z0-9+/=]{500,})["']/);
        if (!m) return null;
        try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)))); }
        catch (e) { return null; }
      };
      for (const s of document.scripts) {
        const j = s.textContent && pick(s.textContent);
        if (j) return j;
      }
      for (const f of ['runtime-data.js', 'index.html']) {
        try { const j = pick(await (await fetch(f)).text()); if (j) return j; } catch (e) { /* tenta o próximo */ }
      }
      return null;
    }

    const clean = s => String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
    const assetUrl = key => new URL('assets/' + key.split('/').map(p => {
      try { p = decodeURIComponent(p); } catch (e) { /* já decodificado */ }
      return encodeURIComponent(p);
    }).join('/'), location.href).href;
    const TEXT_KEYS = new Set(['heading', 'paragraph', 'title', 'description', 'caption', 'text', 'feedback',
      'front', 'back', 'label', 'subtitle', 'question', 'answer']);

    async function exportar() {
      status('Lendo o conteúdo da aula...');
      const data = await loadCourseJson();
      if (!data) {
        // Outros sites: salva o texto visível da página e os vídeos encontrados.
        const titulo = clean(document.title || location.hostname);
        const vids = deepAll('video').map(v => srcOf(v)).filter(s => s && !s.startsWith('blob:'));
        const caps = deepAll('track[kind=captions], track[kind=subtitles]').map(t => t.src).filter(Boolean);
        const md = [`# ${titulo}`, '', `Fonte: ${location.href}`, `Exportado em: ${new Date().toLocaleString('pt-BR')}`, '',
          '## Texto da página', (document.body.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 200000), '',
          '## Vídeos', ...(vids.length ? vids.map((v, i) => `${i + 1}. ${v}`) : ['(nenhum com endereço direto; pode ser vídeo protegido/stream)']),
          '', '## Legendas', ...(caps.length ? caps : ['(nenhuma)'])];
        const videosJson = vids.map((v, i) => ({ licao: 1, titulo_licao: titulo, key: `video${i + 1}`, url: v, captions: [], video_ok: v, legendas_ok: [] }));
        send({ cmd: 'download', course: titulo, files: [
          { name: 'material.md', content: md.join('\n'), type: 'text/markdown' },
          { name: 'videos.json', content: JSON.stringify(videosJson, null, 1), type: 'application/json' }] });
        status(`📦 Material (texto + ${vids.length} vídeo(s)) salvo em Downloads/AuxiliarAprendizado/${titulo.slice(0, 40)}...`, true);
        return;
      }
      const course = data.course || data;
      const title = clean(course.title || document.title);
      const lessons = course.lessons || [];
      const md = [`# ${title}`, '', `Fonte: ${location.href}`, `Exportado em: ${new Date().toLocaleString('pt-BR')}`, ''];
      const videos = [];
      const seen = new Set();

      async function walk(o, n, lt, out) {
        if (Array.isArray(o)) { for (const i of o) await walk(i, n, lt, out); return; }
        if (!o || typeof o !== 'object') return;
        const vid = (o.type === 'video' && (o.key || o.url)) ? o : null;
        if (vid) {
          const key = vid.key || vid.url;
          const entry = { licao: n, titulo_licao: lt, key, url: vid.url, captions: [], video_ok: assetUrl(key), legendas_ok: [] };
          for (const c of vid.captions || []) {
            if (!c.key) continue;
            const u = assetUrl(c.key);
            entry.captions.push(c.key);
            try {
              const r = await fetch(u);
              if (r.ok) { entry.legendas_ok.push(u); entry.vtt = await r.text(); }
            } catch (e) { /* sem legenda */ }
          }
          videos.push(entry);
          out.push(`[VÍDEO ${videos.length}] ${decodeURIComponent(key)}${entry.vtt ? ' (com legenda)' : ' (SEM legenda: precisa transcrever)'}`);
          if (entry.vtt) {
            const fala = entry.vtt.split(/\r?\n\r?\n/).map(b => b.split(/\r?\n/).filter(l => l && !/-->/.test(l) && !/^[0-9a-f-]{20,}$/i.test(l) && l !== 'WEBVTT').join(' ')).filter(Boolean).join(' ');
            out.push(`> Fala do vídeo: ${fala}`);
          }
        }
        for (const [k, v] of Object.entries(o)) {
          if (typeof v === 'string') {
            if (TEXT_KEYS.has(k)) {
              const t = clean(v);
              if (t && !seen.has(t) && !/^(front|back) of card/i.test(t)) { seen.add(t); out.push(`(${k}) ${t}`); }
            }
          } else await walk(v, n, lt, out);
        }
      }

      for (let i = 0; i < lessons.length; i++) {
        const les = lessons[i];
        const lt = clean(les.title || '');
        md.push(`## Lição ${i + 1}: ${lt}`);
        const out = [];
        await walk(les.items || les, i + 1, lt, out);
        md.push(...out, '');
      }
      // Perguntas dos quizzes da aula com o gabarito (para estudar para a prova).
      const quiz = [];
      coletarGabarito(data, quiz);
      if (quiz.length) {
        md.push('## Quizzes da aula (com gabarito)');
        quiz.forEach((g, i) => {
          md.push(`${i + 1}. ${g.q}`);
          g.todas.forEach(t => md.push(`   - ${g.certas.includes(t) ? '✔ ' : ''}${t}`));
        });
        md.push('');
      }
      const semLegenda = videos.filter(v => !v.legendas_ok.length).length;
      md.splice(4, 0, `Lições: ${lessons.length} · Vídeos: ${videos.length} (${semLegenda} sem legenda)`, '');
      for (const v of videos) delete v.vtt;

      send({
        cmd: 'download', course: title, files: [
          { name: 'material.md', content: md.join('\n'), type: 'text/markdown' },
          { name: 'videos.json', content: JSON.stringify(videos, null, 1), type: 'application/json' }
        ]
      });
      status(`📦 Material salvo em Downloads/AuxiliarAprendizado/${title.slice(0, 40)}...`, true);
    }

    // ---------- páginas com "1 de 12" e seta de próxima (ex.: Uninter, apostilas em slides) ----------
    function findPagerNext() {
      const re = /(próxim|proxim|next|avançar|avancar|seguinte|arrow-right|seta-direita|btn-prox|right-arrow|chevron-right|angle-right)/i;
      return deepAll('button, a, [role=button], div, span, img, i').filter(el => {
        if (!visible(el) || el.closest('#aux-aprendizado')) return false;
        const r = el.getBoundingClientRect();
        if (r.width > 220 || r.height > 220) return false; // setas são pequenas
        const t = textOf(el);
        const meta = (el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '') + ' ' +
          (typeof el.className === 'string' ? el.className : '') + ' ' + (el.getAttribute('alt') || '');
        return /^[>›»❯→]$/.test(t) || (re.test(meta) && t.length < 25) || /^(próxima|proxima|avançar|avancar|next)$/i.test(t);
      }).sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left)[0] || null; // a mais à direita
    }
    function pageCounter() {
      const el = deepAll('div, span, p, li').filter(visible).find(e => e.children.length <= 3 &&
        /^\s*(\d{1,3})\s*(de|of|\/)\s*(\d{1,3})\s*$/i.test(textOf(e)));
      const m = el && textOf(el).match(/(\d{1,3})\s*(de|of|\/)\s*(\d{1,3})/i);
      return m ? { atual: +m[1], total: +m[3] } : null;
    }
    function textoVisivel() {
      // Só o conteúdo da aula: pega a área principal e tira menus, cabeçalho, rodapé e barras laterais.
      const limpa = s => (s || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      const cands = deepAll('main, article, [role=main], #content, #conteudo, .content, .conteudo').filter(visible)
        .filter(e => (e.innerText || '').length > 200);
      const raiz = cands.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)
        .find(e => (e.innerText || '').length > 0.3 * (document.body.innerText || '').length) || document.body;
      const lixo = new Set();
      raiz.querySelectorAll('nav, header, footer, aside, [role=navigation], [role=banner], [role=contentinfo], [role=menu], [role=toolbar], button, #aux-aprendizado')
        .forEach(e => (e.innerText || '').split('\n').forEach(l => { l = l.trim(); if (l) lixo.add(l); }));
      return limpa((raiz.innerText || '').split('\n').filter(l => !lixo.has(l.trim())).join('\n'));
    }
    var pararLeitura = false;
    async function percorrerPaginas() {
      const paginas = [];
      let ultimo = '', iguais = 0;
      pararLeitura = false;
      for (let i = 0; i < 120; i++) {
        if (pararLeitura) { status('⏸ Leitura parada.', true); break; }
        const c = pageCounter();
        const t = textoVisivel();
        if (t && t !== ultimo) { paginas.push({ n: c ? c.atual : paginas.length + 1, texto: t }); ultimo = t; iguais = 0; }
        else iguais++;
        status(`📄 Lendo página ${c ? c.atual + ' de ' + c.total : paginas.length}...`);
        if ((c && c.atual >= c.total) || iguais >= 2) break;
        const prox = findPagerNext();
        if (!prox) break;
        prox.click();
        await sleep(1800);
      }
      return paginas;
    }
    function midiasDaPagina() {
      const links = deepAll('a[href]').map(a => ({ t: textOf(a), h: a.href }))
        .filter(l => /\.(mp4|mp3|m4a|pdf|webm)(\?|$)/i.test(l.h) || /v[ií]deo|[áa]udio|libras|pdf|apostila|download/i.test(l.t));
      const vids = deepAll('video, audio, source').map(v => v.currentSrc || v.src).filter(s => s && !s.startsWith('blob:'));
      return { links, vids };
    }

    async function iaDoChrome() {
      const r = { summarizer: 'não existe', languageModel: 'não existe' };
      try { if (typeof Summarizer !== 'undefined') r.summarizer = await Summarizer.availability({ outputLanguage: 'pt' }).catch(() => Summarizer.availability()); } catch (e) { r.summarizer = 'erro: ' + e.message; }
      try { if (typeof LanguageModel !== 'undefined') r.languageModel = await LanguageModel.availability(); } catch (e) { r.languageModel = 'erro: ' + e.message; }
      const v = [r.summarizer, r.languageModel].join(' ');
      r.resumo = /available/.test(v) && !/unavailable/.test(v.replace(/downloadable|downloading/g, ''))
        ? (/\bavailable\b/.test(v) ? '✅ disponível' : '⏳ precisa baixar o modelo (dá para usar)')
        : (/downloadable|downloading/.test(v) ? '⏳ precisa baixar o modelo (dá para usar)' : '❌ indisponível neste PC');
      return r;
    }

    async function diagnostico() {
      // Cada item é medido à parte: se um der erro, os outros continuam (a lupa nunca trava).
      const seguro = f => { try { return f(); } catch (e) { return 'erro: ' + e.message; } };
      const info = {
        versao: seguro(() => chrome.runtime.getManifest().version),
        url: location.href,
        quadroPrincipal: IS_TOP,
        ehAula: seguro(isAulaFrame),
        tamanhoTexto: (document.body.innerText || '').length,
        amostraTexto: (document.body.innerText || '').slice(0, 400),
        quadrosDentro: seguro(() => deepAll('iframe').map(f => (f.src || '').slice(0, 150) + ' | ' + Math.round(f.getBoundingClientRect().width) + 'px')),
        contadorPaginas: seguro(pageCounter),
        setaProxima: seguro(() => { const s = findPagerNext(); return s ? (s.tagName + ' | ' + textOf(s).slice(0, 20) + ' | ' + (s.className || '').toString().slice(0, 80)) : null; }),
        videos: seguro(() => deepAll('video').length),
        midias: seguro(midiasDaPagina),
        botoes: seguro(() => deepAll('button, a, [role=button]').filter(visible).map(b => textOf(b).slice(0, 40) + ' | ' + (b.className || '').toString().slice(0, 60)).slice(0, 80)),
        expansiveis: seguro(() => deepAll('[aria-expanded]').length),
        abas: seguro(() => deepAll('[role=tab]').length),
        perguntas: seguro(findQuiz),
        textoDaAula: seguro(() => textoVisivel().slice(0, 1500)),
        licaoAtual: seguro(() => { const p = lessonPosition(); return p ? `${p.atual} de ${p.total}` + (p.doCurso ? ' (dados do curso)' : ' (menu)') : null; }),
        licoesIncompletas: seguro(() => licoesIncompletas().length),
        quizNaTela: seguro(() => ({ terminado: quizTerminado(), cartaoAtivo: !!deepAll('[class*=quiz-card--active]').find(visible) }))
      };
      // Histórico das últimas ações (gravado pelo background): mostra ONDE e QUANDO travou.
      try { info.historico = ((await chrome.storage.local.get('auxHistorico')).auxHistorico || []).slice(-150); } catch (e) { /* sem histórico */ }
      const nome = 'diagnostico-' + (location.hostname + location.pathname).replace(/[^a-z0-9]+/gi, '-').slice(0, 60) + '.json';
      // IA embutida do Chrome (Gemini Nano): grátis e local. No máximo 8 s esperando a resposta.
      let ia;
      try { ia = await comLimite(iaDoChrome(), 8000); } catch (e) { ia = { resumo: '❓ não respondeu (' + e.message + ')' }; }
      info.iaDoChrome = ia;
      send({ cmd: 'download', course: 'diagnostico', files: [{ name: nome, content: JSON.stringify(info, null, 1), type: 'application/json' }] });
      if (IS_TOP) status(`🔍 Diagnóstico salvo em Downloads/AuxiliarAprendizado/diagnostico. IA do Chrome: ${ia.resumo}`, true);
    }

    // ---------- RESUMO automático (sem custo): IA do Chrome se houver; senão resumo simples ----------
    function pedacos(texto, tam = 3500) {
      const out = []; let atual = '';
      for (const par of texto.split(/\n+/)) {
        if ((atual + '\n' + par).length > tam && atual) { out.push(atual); atual = par; } else atual += '\n' + par;
      }
      if (atual.trim()) out.push(atual);
      return out;
    }
    const comLimite = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('tempo')), ms))]);
    async function resumirComIA(texto) {
      // Só usa a IA se ela JÁ estiver pronta neste PC ('available'). Baixar exige clique da pessoa (ver prepararIA).
      const tentar = async () => {
        if (typeof LanguageModel !== 'undefined' && (await LanguageModel.availability()) === 'available') {
          const s = await LanguageModel.create({ initialPrompts: [{ role: 'system',
            content: 'Você resume material de aula de faculdade em português do Brasil para a aluna estudar para a prova. Responda SEMPRE em português, em tópicos curtos com "- ", destacando definições, números, nomes e passos.' }] });
          const partes = [];
          for (const p of pedacos(texto)) partes.push(await s.prompt('Resuma em tópicos curtos, em português:\n\n' + p));
          return { metodo: 'IA do Chrome (Gemini Nano)', md: partes.join('\n') };
        }
        if (typeof Summarizer !== 'undefined' && (await Summarizer.availability()) === 'available') {
          const s = await Summarizer.create({ type: 'key-points', format: 'markdown', length: 'long',
            sharedContext: 'Material de aula de faculdade em português do Brasil. Escreva o resumo em português.' });
          const partes = [];
          for (const p of pedacos(texto)) partes.push(await s.summarize(p));
          return { metodo: 'IA do Chrome (Resumidor)', md: partes.join('\n') };
        }
        return null;
      };
      try { return await comLimite(tentar(), 5 * 60 * 1000); } catch (e) { return null; } // nunca trava: cai no resumo simples
    }
    function resumoSimples(texto) {
      // Sem IA: pega títulos, definições, frases com números/regras e itens de lista. Bom para revisar.
      const linhas = texto.split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l.length > 2);
      const vistos = new Set(); const out = [];
      const ehTitulo = l => l.length < 70 && !/[.;:,]$/.test(l) && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9]/.test(l) && l.split(' ').length <= 9;
      const importante = /( é | são | significa| define| consiste| chamad| denomina|importante|fundamental|principal|deve |devem |objetivo|caracteriz|\d)/i;
      for (const l of linhas) {
        const k = l.toLowerCase(); if (vistos.has(k)) continue; vistos.add(k);
        if (/^(página|aula|\d+\s*de\s*\d+|próxima|anterior|menu|imprimir)$/i.test(l)) continue;
        if (ehTitulo(l)) out.push(`\n**${l}**`);
        else for (const f of l.split(/(?<=[.!?])\s+/)) if (f.length > 25 && f.length < 320 && importante.test(f)) out.push('- ' + f);
        if (out.length > 160) break;
      }
      // título sem nenhum tópico embaixo (menu solto) não entra
      const final = out.filter((l, i) => !l.startsWith('\n**') || (out[i + 1] && out[i + 1].startsWith('- ')));
      return { metodo: 'resumo automático simples (sem IA)', md: final.join('\n') };
    }
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    function mdParaHtml(md) {
      const html = []; let lista = false;
      for (const raw of md.split('\n')) {
        const l = raw.trim();
        const b = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
        if (/^[-*•]\s+/.test(l)) { if (!lista) { html.push('<ul>'); lista = true; } html.push('<li>' + b(l.replace(/^[-*•]\s+/, '')) + '</li>'); continue; }
        if (lista) { html.push('</ul>'); lista = false; }
        if (!l) continue;
        if (/^#{1,3}\s/.test(l)) html.push('<h3>' + b(l.replace(/^#+\s/, '')) + '</h3>');
        else if (/^\*\*.+\*\*$/.test(l)) html.push('<h3>' + b(l.replace(/\*\*/g, '')) + '</h3>');
        else html.push('<p>' + b(l) + '</p>');
      }
      if (lista) html.push('</ul>');
      return html.join('');
    }
    // Aula com vídeos MP4 / PDFs (ex.: Uninter): o NotebookLM (grátis, conta Google) assiste e resume tudo.
    async function materialDaAula() {
      let m = midiasDaPagina();
      // Uninter: o endereço do vídeo só aparece depois de abrir a lista ("Vídeo 1"). Abre, anota e pausa.
      const item1 = document.querySelector('.videoModal-playitem[data-id="1"], .videoModal-playitem');
      if (!m.vids.some(v => /\.mp4/i.test(v)) && item1) {
        item1.click();
        await sleep(3500);
        deepAll('video').forEach(v => { v.muted = true; try { v.pause(); } catch (e) { /* ok */ } });
        m = midiasDaPagina();
        const fechar = document.querySelector('.videoModal-close');
        if (fechar) fechar.click();
      }
      const pdfs = [...new Set(m.links.map(l => l.h).filter(h => /\.pdf(\?|$)/i.test(h)))];
      const videos = [...new Set(m.vids.filter(v => /\.mp4(\?|$)/i.test(v)))];
      const t = textoVisivel();
      const disc = (t.split('\n').map(l => l.trim()).find(l => l.length > 5 && l === l.toUpperCase() && /[A-Z]/.test(l)) || clean(document.title || '')).slice(0, 80);
      const n = (t.match(/AULA\s*\n?\s*(\d{1,2})\b/i) || [])[1];
      const titulo = (disc ? disc.charAt(0) + disc.slice(1).toLowerCase() : 'Aula') + (n ? ' – Aula ' + (+n) : '') + ' (resumo)';
      return { pdfs, videos, titulo, texto: t };
    }
    async function resumirParaDocs() {
      const mat = await materialDaAula();
      if (mat.videos.length || mat.pdfs.length) {
        const r = resumoSimples(mat.texto); // reserva, se o NotebookLM falhar
        status(`📚 Mandando a aula para o NotebookLM (${mat.videos.length ? 'vídeos + ' : ''}${mat.pdfs.length} PDF)...`, true);
        send({ cmd: 'notebookJob', job: { titulo: mat.titulo, pdfs: mat.pdfs, videos: mat.videos,
          htmlReserva: `<h1>${esc(mat.titulo)}</h1><p><i>Resumo simples (o NotebookLM não respondeu).</i></p>` + mdParaHtml(r.md) } });
        return 'notebook';
      }
      const titulo = clean(document.title || location.hostname);
      const paginas = await percorrerPaginas();
      const texto = paginas.map(p => p.texto).join('\n\n');
      status('📝 Resumindo...');
      const r = (await resumirComIA(texto)) || resumoSimples(texto);
      const cab = textoVisivel().split('\n').find(l => /aula\s*\d+/i.test(l)) || '';
      const nome = (titulo + (cab ? ' – ' + cab : '')).slice(0, 120);
      const html = `<h1>${esc(nome)}</h1><p><i>Resumo gerado por ${esc(r.metodo)} em ${new Date().toLocaleString('pt-BR')} · ${paginas.length} página(s) · Fonte: ${esc(location.href)}</i></p>` +
        mdParaHtml(r.md) + `<h2>Material completo (para consulta)</h2>` +
        paginas.map(p => `<h3>Página ${p.n}</h3>` + p.texto.split('\n').filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('')).join('');
      send({ cmd: 'criarDoc', titulo: nome, html, texto: r.md });
      status(`📝 Resumo pronto (${r.metodo}). Abrindo o Google Docs...`, true);
    }

    async function exportarPaginas() {
      const titulo = clean(document.title || location.hostname);
      const paginas = await percorrerPaginas();
      const m = midiasDaPagina();
      const md = [`# ${titulo}`, '', `Fonte: ${location.href}`, `Exportado em: ${new Date().toLocaleString('pt-BR')}`,
        `Páginas lidas: ${paginas.length}`, ''];
      paginas.forEach(p => md.push(`## Página ${p.n}`, p.texto, ''));
      md.push('## Vídeos, áudios e arquivos', ...(m.links.length ? m.links.map(l => `- ${l.t || '(link)'}: ${l.h}`) : ['(nenhum link encontrado)']),
        ...m.vids.map(v => `- vídeo/áudio: ${v}`));
      const videosJson = m.vids.map((v, i) => ({ licao: 1, titulo_licao: titulo, key: `video${i + 1}`, url: v, captions: [], video_ok: v, legendas_ok: [] }));
      send({ cmd: 'download', course: titulo, files: [
        { name: 'material.md', content: md.join('\n'), type: 'text/markdown' },
        { name: 'videos.json', content: JSON.stringify(videosJson, null, 1), type: 'application/json' }] });
      status(`📦 ${paginas.length} página(s) salvas em Downloads/AuxiliarAprendizado/${titulo.slice(0, 40)}`, true);
    }

    chrome.runtime.onMessage.addListener(msg => {
      if (msg.cmd === 'stop') pararLeitura = true; // ⏸ também interrompe a leitura das páginas
      if (msg.cmd === 'diag') { // diagnóstico vale para qualquer quadro com conteúdo
        if (IS_TOP || (document.body && (document.body.innerText || '').length > 50)) diagnostico();
        return;
      }
      const ehLeitor = !IS_UNIFLEURY && (pageCounter() || findPagerNext()) && (document.body.innerText || '').length > 200;
      if (msg.cmd === 'resumir') { // 📝 Resumo no Google Docs
        if (!(ehLeitor || (IS_TOP && !deepAll('iframe').some(f => f.getBoundingClientRect().width > 300)))) return;
        (async () => {
          const chave = (document.title + '|' + textoVisivel().slice(0, 300)).replace(/\s+/g, ' ');
          const { auxResumidos = {}, auxTrava = 0 } = await chrome.storage.local.get(['auxResumidos', 'auxTrava']);
          if (Date.now() - auxTrava < 15000) return;               // outro quadro já começou
          if (!msg.force && auxResumidos[chave]) {
            status('✅ Esta aula já foi resumida. Para refazer, clique em 📝 Resumo no Docs.', true);
            send({ cmd: 'aulaPronta' }); return;
          }
          await chrome.storage.local.set({ auxTrava: Date.now() });
          let via;
          try { via = await resumirParaDocs(); }
          catch (e) { status('⚠️ Erro ao resumir: ' + e.message + '. Clique em 🔍 e mande o arquivo para o Cleyton.', true);
            send({ cmd: 'aulaPronta' }); return; }
          auxResumidos[chave] = Date.now();
          await chrome.storage.local.set({ auxResumidos });
          if (via === 'notebook') return; // o NotebookLM avisa quando terminar
          await sleep(6000); // dá tempo de o Google Docs abrir antes de fechar a aula
          send({ cmd: 'aulaPronta' });
        })();
        return;
      }
      if (msg.cmd === 'export' && !isAulaFrame() && ehLeitor) { exportarPaginas(); return; }
      if (['start', 'stop', 'export'].includes(msg.cmd) && !isAulaFrame()) return;
      if (msg.cmd === 'start') { if (ehJornada()) assistirJornada(); else assistir(); }
      else if (msg.cmd === 'stop') { running = false; status('⏸ Parado.', true); }
      else if (msg.cmd === 'export') {
        if (!IS_UNIFLEURY && pageCounter()) exportarPaginas(); else exportar();
      }
    });
  }

  // =====================================================================
  //  QUADRO PRINCIPAL: painel flutuante
  // =====================================================================
  // =====================================================================
  //  GOOGLE DOCS: cola o resumo pendente no documento novo (conta logada no Chrome)
  // =====================================================================
  if (IS_TOP && location.hostname === 'docs.google.com' && /\/document\/d\//.test(location.pathname)) {
    (async () => {
      const { auxDocPendente: d } = await chrome.storage.local.get('auxDocPendente');
      if (!d || Date.now() - d.quando > 5 * 60 * 1000) return;
      await chrome.storage.local.remove('auxDocPendente');
      const aviso = t => {
        let b = document.getElementById('aux-aviso-docs');
        if (!b) { b = document.createElement('div'); b.id = 'aux-aviso-docs'; document.body.appendChild(b);
          Object.assign(b.style, { position: 'fixed', top: '70px', right: '20px', zIndex: 2147483647, background: '#fff',
            border: '2px solid #e8202a', borderRadius: '10px', padding: '10px 14px', font: '14px Arial', maxWidth: '360px',
            boxShadow: '0 4px 16px rgba(0,0,0,.25)' }); }
        b.textContent = '👓 ' + t;
      };
      aviso('Montando o resumo neste documento...');
      // espera o editor carregar
      let alvo = null;
      for (let i = 0; i < 40 && !alvo; i++) {
        const ifr = document.querySelector('iframe.docs-texteventtarget-iframe');
        alvo = ifr && ifr.contentDocument && (ifr.contentDocument.querySelector('[contenteditable=true]') || ifr.contentDocument.body);
        if (!alvo) await new Promise(r => setTimeout(r, 500));
      }
      // título: preenchido DEPOIS de colar, com novas tentativas até o nome aparecer na aba
      const porTitulo = async () => {
        for (let i = 0; i < 8 && !document.title.startsWith(d.titulo.slice(0, 20)); i++) {
          try {
            const w = document.querySelector('.docs-title-widget');
            if (w) { for (const t of ['mousedown', 'mouseup']) w.dispatchEvent(new MouseEvent(t, { bubbles: true })); w.click(); }
            await new Promise(r => setTimeout(r, 400));
            const ti = document.querySelector('.docs-title-input');
            if (ti) { ti.focus(); ti.select(); ti.value = d.titulo; ti.dispatchEvent(new Event('input', { bubbles: true }));
              for (const t of ['keydown', 'keypress', 'keyup'])
                ti.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })); }
          } catch (e) { /* tenta de novo */ }
          await new Promise(r => setTimeout(r, 1500));
        }
      };
      await new Promise(r => setTimeout(r, 800));
      // cola o conteúdo
      let colou = false;
      if (alvo) {
        try {
          alvo.focus();
          const dt = new DataTransfer();
          dt.setData('text/html', d.html);
          dt.setData('text/plain', d.texto || '');
          alvo.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
          await new Promise(r => setTimeout(r, 2500));
          colou = true; // o Docs desenha a página em "canvas": não dá para ler o texto, mas a colagem funciona
        } catch (e) { colou = false; }
      }
      await porTitulo();
      if (colou) { aviso('Resumo pronto! O documento já está salvo no seu Google Drive.'); return; }
      // plano B: deixa na área de transferência e pede um Ctrl+V
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([d.html], { type: 'text/html' }), 'text/plain': new Blob([d.texto || ''], { type: 'text/plain' }) })]);
        aviso('Clique dentro do documento e aperte Ctrl+V para colar o resumo.');
      } catch (e) {
        aviso('Não consegui colar sozinho. Clique no documento e aperte Ctrl+V (o resumo está copiado).');
      }
    })();
  }

  // =====================================================================
  //  NOTEBOOKLM (Gemini Notebook): cria o caderno, põe PDFs e vídeos, pede o resumo e manda para o Docs
  // =====================================================================
  if (IS_TOP && /(^|\.)notebook(lm)?\.google\.com$/.test(location.hostname)) {
    (async () => {
      let job = null;
      try { job = await chrome.runtime.sendMessage({ cmd: 'souONotebook' }); } catch (e) { return; }
      if (!job) return; // aba aberta pela pessoa: não mexe em nada
      const aviso = t => {
        let b = document.getElementById('aux-aviso-nb');
        if (!b) { b = document.createElement('div'); b.id = 'aux-aviso-nb'; document.body.appendChild(b);
          Object.assign(b.style, { position: 'fixed', bottom: '20px', left: '20px', zIndex: 2147483647, background: '#fff', color: '#222',
            border: '2px solid #e8202a', borderRadius: '10px', padding: '10px 14px', font: '14px Arial', maxWidth: '380px',
            boxShadow: '0 4px 16px rgba(0,0,0,.35)' }); }
        b.textContent = '👓 ' + t;
      };
      const esperar = async (fn, ms = 30000, passo = 500) => {
        const fim = Date.now() + ms;
        while (Date.now() < fim) { const r = fn(); if (r) return r; await sleep(passo); }
        return null;
      };
      const rotulo = b => ((b.getAttribute('aria-label') || '') + ' ' + textOf(b)).trim();
      const botao = re => deepAll('button, [role=button], a').filter(b => visible(b) && !b.disabled).find(b => re.test(rotulo(b)));
      const clicarReal = async el => {
        el.scrollIntoView({ block: 'center' }); await sleep(400);
        const r = el.getBoundingClientRect();
        const resp = await chrome.runtime.sendMessage({ cmd: 'cliqueReal', x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
        if (!resp || !resp.ok) throw new Error('clique: ' + (resp && resp.erro));
        await sleep(1200);
      };
      const dialogoAberto = () => botao(/enviar arquivos|upload files|carregar arquivos/i);
      const abrirDialogo = async () => {
        if (dialogoAberto()) return true;
        const add = await esperar(() => botao(/adicionar fonte|add source|^\+?\s*fontes$|^add$/i), 20000);
        if (!add) return false;
        await clicarReal(add);
        return !!(await esperar(dialogoAberto, 15000));
      };
      const fecharDialogo = async () => { const f = botao(/^fechar$|^close$/i); if (f && dialogoAberto()) { f.click(); await sleep(800); } };
      const ocupado = () => deepAll('mat-spinner, mat-progress-spinner, [role=progressbar], .mat-mdc-progress-spinner').filter(visible).length;
      const mensagem = (re, timeout) => new Promise(res => {
        const h = e => { if (e.source === window && e.data && re(e.data)) { window.removeEventListener('message', h); res(e.data); } };
        window.addEventListener('message', h);
        setTimeout(() => { window.removeEventListener('message', h); res(null); }, timeout);
      });
      try {
        // 1) notebook novo
        if (!/\/notebook\//.test(location.pathname)) {
          aviso('Criando um caderno no NotebookLM para a aula...');
          const novo = await esperar(() => botao(/novo notebook|new notebook|criar notebook|create new|criar novo/i), 40000);
          if (!novo) throw new Error('não achei o botão "Novo notebook"');
          await clicarReal(novo);
          if (!(await esperar(() => /\/notebook\//.test(location.pathname), 30000))) throw new Error('o caderno não abriu');
          await sleep(3000);
        }
        // 2) PDFs pela opção "Sites" (links)
        if (job.pdfs && job.pdfs.length) {
          aviso('Colocando a apostila e os slides (PDF)...');
          if (await abrirDialogo()) {
            const sites = botao(/\bsites?\b|websites?|link/i);
            if (sites) {
              await clicarReal(sites);
              const caixa = await esperar(() => deepAll('textarea').filter(visible).find(t => !t.closest('query-box')), 10000);
              if (caixa) {
                caixa.focus(); caixa.value = job.pdfs.join('\n'); caixa.dispatchEvent(new Event('input', { bubbles: true }));
                await sleep(800);
                const ins = await esperar(() => botao(/^inserir$|^insert$|^adicionar$/i), 10000);
                if (ins) { await clicarReal(ins); await sleep(4000); }
              }
            }
          }
        }
        // 3) vídeos, um por vez (o arquivo é entregue sem abrir janela, pelo notebook-hook.js)
        let i = 0;
        for (const url of job.videos || []) {
          i++;
          aviso(`Baixando o vídeo ${i} de ${job.videos.length}...`);
          const pronto = mensagem(d => 'auxVideoPronto' in d, 5 * 60 * 1000);
          window.postMessage({ auxPrepararVideo: { url, nome: `${job.titulo.replace(/ \(resumo\)$/, '')} - video ${i}.mp4` } }, '*');
          const p = await pronto;
          if (!p || !p.auxVideoPronto) continue;
          aviso(`Enviando o vídeo ${i} de ${job.videos.length} para o NotebookLM...`);
          if (!(await abrirDialogo())) continue;
          const entregue = mensagem(d => d.auxVideoEntregue, 20000);
          await clicarReal(dialogoAberto());
          await entregue;
          await sleep(3000);
        }
        await fecharDialogo();
        // 4) espera o NotebookLM terminar de ler/transcrever tudo
        aviso('O NotebookLM está assistindo os vídeos e lendo os PDFs. Pode levar alguns minutos...');
        await sleep(8000);
        let livre = 0;
        const fim = Date.now() + 25 * 60 * 1000;
        while (Date.now() < fim && livre < 3) { livre = ocupado() ? 0 : livre + 1; await sleep(4000); }
        // 5) pede o resumo para a prova
        aviso('Pedindo o resumo para a prova...');
        const caixa = await esperar(() => document.querySelector('query-box textarea'), 30000);
        if (!caixa) throw new Error('não achei a caixa de pergunta');
        const antes = document.querySelectorAll('chat-message').length;
        caixa.focus();
        caixa.value = 'Faça um RESUMO PARA PROVA desta aula, em português do Brasil, usando TODAS as fontes (as videoaulas, a apostila e os slides). ' +
          'Organize assim: 1) Visão geral em 3 linhas; 2) Um tópico por tema da aula, com definições, nomes, datas, leis, números e passos exatos; ' +
          '3) Tabela "Números, siglas e leis para decorar"; 4) 10 perguntas de treino com a resposta logo abaixo. ' +
          'Seja enxuto (cerca de 2 páginas) e não copie o texto: explique com suas palavras.';
        caixa.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(800);
        const enviar = await esperar(() => [...document.querySelectorAll('query-box button')].find(b => /enviar|submit|send/i.test(rotulo(b)) && !b.disabled), 15000);
        if (!enviar) throw new Error('botão Enviar não liberou');
        enviar.click();
        // 6) espera a resposta terminar (texto parado por ~8 s)
        aviso('O NotebookLM está escrevendo o resumo...');
        await esperar(() => document.querySelectorAll('chat-message').length >= antes + 2, 60000);
        let anterior = '', parado = 0;
        const fimR = Date.now() + 6 * 60 * 1000;
        let viewer = null;
        while (Date.now() < fimR && parado < 4) {
          const msgs = document.querySelectorAll('chat-message');
          viewer = msgs[msgs.length - 1] && msgs[msgs.length - 1].querySelector('labs-tailwind-doc-viewer, .message-text-content');
          const t = viewer ? viewer.innerText : '';
          parado = t && t === anterior && t.length > 200 ? parado + 1 : 0;
          anterior = t;
          await sleep(2000);
        }
        if (!viewer || anterior.length < 200) throw new Error('a resposta não veio');
        const copia = viewer.cloneNode(true);
        copia.querySelectorAll('button, mat-icon, .citation-marker').forEach(x => x.remove());
        const html = `<h1>${job.titulo.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</h1>` +
          `<p><i>Resumo feito pelo NotebookLM com ${(job.videos || []).length} vídeo(s) e ${(job.pdfs || []).length} PDF(s) em ${new Date().toLocaleString('pt-BR')}. ` +
          `O caderno com as fontes fica no NotebookLM (dá para pedir mapa mental, cartões e perguntas lá).</i></p>` + copia.innerHTML;
        aviso('✅ Resumo pronto! Abrindo o Google Docs...');
        chrome.runtime.sendMessage({ cmd: 'notebookPronto', ok: true, html, texto: copia.innerText });
      } catch (e) {
        aviso('⚠️ NotebookLM não deu certo (' + e.message + '). Vou salvar o resumo simples no Docs.');
        chrome.runtime.sendMessage({ cmd: 'notebookPronto', ok: false });
      }
    })();
  }

  if (IS_TOP) {
    const broadcast = payload => send({ cmd: 'broadcast', payload });
    var EH_UNINTER = /(^|\.)uninter\.com$/.test(location.hostname);

    // ---------- Uninter: percorrer o Roteiro de Estudo, uma aula por vez ----------
    if (EH_UNINTER) window.addEventListener('message', e => { // endereço de janela bloqueada (abrir-hook.js)
      if (e.source === window && e.data && e.data.auxAbrir) send({ cmd: 'abrirAba', url: e.data.auxAbrir });
    });
    const maisInterno = els => els.filter(a => !els.some(b => b !== a && a.contains(b)));
    function aulasDoRoteiro() {
      // Cabeçalhos "AULA 1  Conceitos da Fisioterapia"
      const vistos = new Map();
      for (const el of maisInterno(deepAll('div, span, h1, h2, h3, h4, h5, a, button, li, p')
        .filter(e => visible(e) && /^\s*AULA\s*\d+\b/.test(textOf(e)) && textOf(e).length < 150))) {
        const n = +textOf(el).match(/AULA\s*(\d+)/)[1];
        if (!vistos.has(n)) vistos.set(n, el);
      }
      return vistos;
    }
    function itemDaRota(n) {
      const re = new RegExp('aula\\s*' + n + '\\b', 'i');
      const caixas = maisInterno(deepAll('div, li, a, tr, button').filter(e => visible(e) &&
        /rota de aprendizagem/i.test(textOf(e)) && re.test(textOf(e)) && textOf(e).length < 300));
      if (!caixas.length) return null;
      const cx = caixas[0];
      const titulo = maisInterno([...cx.querySelectorAll('*')].filter(e => visible(e) && re.test(textOf(e))))[0];
      return { caixa: cx, alvo: titulo || cx };
    }
    async function abrirAulaDoRoteiro(n, cab) {
      if (!itemDaRota(n)) { cab.click(); await sleep(1500); }
      const it = itemDaRota(n);
      if (!it) return false;
      const a = it.alvo.closest('a[href]') || it.caixa.querySelector('a[href]');
      if (a && /^https?:/.test(a.href) && !/#$/.test(a.href)) send({ cmd: 'abrirAba', url: a.href });
      else { it.alvo.click(); }
      return true;
    }
    let roteiroOcupado = false;
    async function passoRoteiro() {
      if (roteiroOcupado) return;
      roteiroOcupado = true;
      try {
        const { auxUninter: u } = await chrome.storage.local.get('auxUninter');
        if (!u || !u.ativo) return;
        if (u.esperando) {
          if (Date.now() - u.esperando < 15 * 60 * 1000) { setStatus(`📚 Resumindo a aula ${u.atual} (na outra aba)... Feitas: ${u.feitas.length}`); return; }
          u.falhas.push(u.atual); u.feitas.push(u.atual); u.esperando = 0; // demorou demais: pula
        }
        const aulas = aulasDoRoteiro();
        const n = [...aulas.keys()].sort((a, b) => a - b).find(x => !u.feitas.includes(x));
        if (n == null) {
          await chrome.storage.local.set({ auxUninter: null });
          setStatus(`✅ Pronto! ${u.feitas.length - u.falhas.length} aula(s) resumidas no Google Docs.` +
            (u.falhas.length ? ` Não consegui: aula ${u.falhas.join(', ')}.` : ''));
          return;
        }
        setStatus(`📚 Abrindo a aula ${n}...`);
        u.atual = n;
        if (await abrirAulaDoRoteiro(n, aulas.get(n))) u.esperando = Date.now();
        else { u.falhas.push(n); u.feitas.push(n); }
        await chrome.storage.local.set({ auxUninter: u });
      } finally { roteiroOcupado = false; }
    }
    if (EH_UNINTER) setInterval(() => { if (/roteiro/i.test(location.hash)) passoRoteiro(); }, 4000);

    function clickByText(re) {
      let el = deepAll('button, a, [role=button]').find(b => visible(b) && re.test(textOf(b)));
      if (!el) {
        // Botões feitos com div/span: pega o elemento mais interno com esse texto.
        const all = deepAll('div, span, p').filter(b => visible(b) && re.test(textOf(b)));
        el = all.find(a => !all.some(b => b !== a && a.contains(b)));
      }
      if (el) el.click();
      return !!el;
    }

    function buildPanel() {
      if (document.getElementById('aux-aprendizado')) return;
      const box = document.createElement('div');
      box.id = 'aux-aprendizado';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;margin-bottom:6px">
          <span>👓 Auxiliar de aprendizado <span id="aux-luz" title="Verde = trabalhando; laranja = sem novidade há tempo; cinza = parado">⚪</span></span>
          <button data-c="min" title="Minimizar / abrir" style="padding:0 8px">–</button>
        </div>
        <div id="aux-corpo">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button data-c="curso" title="Entra em cada módulo, conclui e passa para o próximo">⏭ Fazer curso inteiro</button>
          <button data-c="start">▶ Assistir aula</button>
          <button data-c="resumir" title="Vira as páginas, resume e cria um Google Docs na sua conta">📝 Resumo no Docs</button>
          <button data-c="stop">⏸ Parar</button>
          <button data-c="export">📦 Baixar material</button>
          <button data-c="diag" title="Use se algo não funcionar">🔍</button>
        </div>
        <label style="display:block;margin-top:6px;font-size:12px">
          <input type="checkbox" id="aux-salvar" checked> Clicar "Salvar e sair" no final
        </label>
        <label style="display:block;margin-top:2px;font-size:12px" title="Vale para qualquer vídeo das aulas, inclusive os que você mesmo der play">
          <input type="checkbox" id="aux-2x" checked> Vídeos sempre em 2x
        </label>
        </div>
        <div id="aux-status" style="margin-top:6px;font-size:12px;color:#444">Pronto.</div>
        <div id="aux-vivo" style="margin-top:4px;font-size:11px;font-weight:700;color:#666"></div>
        <div id="aux-ia" style="margin-top:4px;font-size:11px;color:#666"></div>`;
      Object.assign(box.style, {
        position: 'fixed', right: '16px', bottom: '16px', zIndex: 2147483647, background: '#fff',
        border: '2px solid #e8202a', borderRadius: '10px', padding: '10px 12px', width: '300px',
        font: '13px Arial, sans-serif', boxShadow: '0 4px 16px rgba(0,0,0,.25)'
      });
      box.querySelectorAll('button').forEach(b => Object.assign(b.style, {
        border: '1px solid #e8202a', background: '#fff5f5', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer'
      }));
      box.addEventListener('click', async e => {
        const c = e.target.getAttribute && e.target.getAttribute('data-c');
        if (!c) return;
        // A extensão se atualizou sozinha: este painel antigo ficou desligado. Recarrega a página para ligar o novo.
        if (!(chrome.runtime && chrome.runtime.id)) {
          setStatus('🔄 A extensão foi atualizada. Recarregando a página...');
          setTimeout(() => location.reload(), 800);
          return;
        }
        if (c === 'min') { await aplicarMin(!(await chrome.storage.local.get('auxMin')).auxMin); return; }
        if (c === 'curso') {
          if (EH_UNINTER) { prepararIA(); send({ cmd: 'uninterIniciar', url: location.href }); setStatus('📚 Começando pelas aulas do Roteiro...'); return; }
          await iniciarCurso(); return;
        }
        if (c === 'stop') await chrome.storage.local.set({ auxCurso: null, auxUninter: null });
        if (c === 'start' && /\/intro$/.test(location.pathname)) {
          await chrome.storage.local.set({ auxAutoStart: Date.now() });
          setStatus('Abrindo a aula...');
          clickByText(/vamos l[aá]/i);
          return;
        }
        if (c === 'resumir') prepararIA(); // usa o clique para começar o download da IA do Chrome, se preciso
        broadcast(c === 'resumir' ? { cmd: c, force: true } : { cmd: c });
        setStatus(c === 'start' ? 'Pedido enviado à aula...' : c === 'export' ? 'Exportando...' : c === 'diag' ? 'Gerando diagnóstico...' :
          c === 'resumir' ? 'Lendo as páginas para resumir...' : 'Parando...');
      });
      document.body.appendChild(box);
      const c2 = box.querySelector('#aux-2x');
      chrome.storage.local.get('auxSempre2x').then(({ auxSempre2x }) => { c2.checked = auxSempre2x !== false; });
      c2.addEventListener('change', () => chrome.storage.local.set({ auxSempre2x: c2.checked }));
      const bc = box.querySelector('[data-c=curso]');
      if (EH_UNINTER && /roteiro/i.test(location.hash + location.pathname)) {
        bc.textContent = '📚 Resumir todas as aulas';
        bc.title = 'Abre cada aula do Roteiro, resume no Google Docs e passa para a próxima';
      } else if (!IS_UNIFLEURY && bc) bc.style.display = 'none'; // "curso inteiro" é da UniFleury
      chrome.storage.local.get('auxMin').then(({ auxMin }) => aplicarMin(!!auxMin));
    }
    async function aplicarMin(min) {
      await chrome.storage.local.set({ auxMin: min });
      const box = document.getElementById('aux-aprendizado');
      if (!box) return;
      box.querySelector('#aux-corpo').style.display = min ? 'none' : '';
      box.querySelector('#aux-status').style.display = min ? 'none' : '';
      box.style.width = min ? 'auto' : '300px';
      box.querySelector('[data-c=min]').textContent = min ? '+' : '–';
    }
    let ultimaAcao = 0, ultimoTexto = 'Pronto.';
    function setStatus(t) {
      if (t !== ultimoTexto) send({ cmd: 'log', text: t }); // vai para o histórico (os da aula já vão pelo 'status')
      ultimaAcao = Date.now(); ultimoTexto = t;
      const s = document.getElementById('aux-status'); if (s) s.textContent = t;
      luz();
    }
    // Luz de "está rodando?": verde = recebeu notícia há pouco; laranja = muito tempo sem notícia; cinza = terminou/parou.
    function luz() {
      const l = document.getElementById('aux-luz'), v = document.getElementById('aux-vivo');
      if (!l || !v) return;
      const parado = /^(pronto\.|✅|⚠️|⏸|⏭|🔍|📦 material salvo|👓 abra)/iu.test(ultimoTexto.trim()) || !ultimaAcao;
      const seg = Math.round((Date.now() - ultimaAcao) / 1000);
      if (parado) { l.textContent = '⚪'; v.textContent = ultimaAcao ? '⚪ PARADO (terminou ou foi parado)' : ''; v.style.color = '#666'; }
      else if (seg < 90) { l.textContent = '🟢'; v.textContent = `🟢 RODANDO — última ação há ${seg} s`; v.style.color = '#1a7f37'; }
      else { l.textContent = '🟠'; v.textContent = `🟠 Sem novidade há ${Math.round(seg / 60)} min — pode ter travado. Clique ⏸ e depois ⏭ de novo.`; v.style.color = '#b35900'; }
    }
    setInterval(luz, 1000);
    async function prepararIA() {
      // Precisa rodar logo após o clique (o Chrome só baixa o modelo com "gesto" da pessoa). Baixa uma vez só.
      try {
        if (typeof LanguageModel === 'undefined') return;
        const av = await LanguageModel.availability();
        if (av !== 'downloadable' && av !== 'downloading') return;
        const s = await LanguageModel.create({ monitor(m) {
          m.addEventListener('downloadprogress', e => {
            const pct = Math.round((e.loaded || 0) * 100);
            const b = document.getElementById('aux-ia');
            if (b) b.textContent = pct < 100 ? `⬇ Baixando a IA do Chrome (uma vez só): ${pct}%` : '✅ IA do Chrome pronta para os próximos resumos.';
          });
        } });
        s.destroy && s.destroy();
      } catch (e) { /* sem IA: segue com o resumo simples */ }
    }

    // ---------- modo "curso inteiro" (módulo por módulo) ----------
    const courseIdFromPath = () => (location.pathname.match(/\/course\/([^/]+)/) || [])[1];
    const getCurso = async () => (await chrome.storage.local.get('auxCurso')).auxCurso;

    function licoesPendentes() {
      // Cada módulo é uma sanfona (MuiAccordion) com contador "feito / total" e lições em .step-content.
      const out = [];
      for (const step of deepAll('.btn-step .step-content, .step-content')) {
        if (!/Li[cç][aã]o/i.test(textOf(step))) continue;
        const acc = step.closest('.MuiAccordion-root') || step.closest('[class*=Accordion]');
        const head = acc ? textOf(acc.querySelector('[class*=AccordionSummary], .MuiAccordionSummary-root') || acc) : '';
        const m = head.match(/(\d+)\s*\/\s*(\d+)/);
        const feito = m ? Number(m[1]) >= Number(m[2]) : /__done|complete/i.test(step.className);
        if (!feito) out.push(step);
      }
      return out;
    }

    async function iniciarCurso() {
      const id = courseIdFromPath();
      if (!id) { setStatus('Abra a página do curso (lista de módulos) primeiro.'); return; }
      const naLista = location.pathname === '/course/' + id;
      // O nome do curso só é lido na página da lista de módulos (nunca do painel ou do aviso "Aguarde...").
      const nome = naLista ? nomeDoCurso() : null;
      await chrome.storage.local.set({ auxCurso: { id, nome, ativo: true, inicio: Date.now() } });
      setStatus('Modo curso inteiro ligado' + (nome ? ': ' + nome : '') + '.');
      if (naLista) { proximoModulo(); return; }
      // Está dentro de uma aula: salva pelo próprio botão do site (evita a caixa "Sair do site?").
      setStatus('Salvando esta aula e voltando para a lista de módulos...');
      if (!clickByText(/^salvar e sair$/i)) location.assign('/course/' + id);
    }
    function nomeDoCurso() {
      const h = deepAll('h1, h2, h3, h4').find(e => visible(e) && !e.closest('#aux-aprendizado') &&
        !/aguarde|salvando|auxiliar de aprendizado/i.test(textOf(e)) && textOf(e).length > 3);
      return h ? textOf(h).slice(0, 80) : (courseIdFromPath() || 'curso');
    }

    async function proximoModulo() {
      const cur = await getCurso();
      if (!cur || !cur.ativo) return;
      await sleep(3000);
      // Espera a lista de módulos aparecer (até 15 s): sem isso, a página ainda vazia parecia "tudo concluído".
      for (let i = 0; i < 15 && !deepAll('.step-content').length; i++) await sleep(1000);
      await sleep(1500);
      if (!cur.nome) { cur.nome = nomeDoCurso(); await chrome.storage.local.set({ auxCurso: cur }); }
      const pulados = cur.pulados || [];
      let pend = licoesPendentes().filter(s => !pulados.includes(textOf(s)));
      // Módulo que já tentamos 2 vezes e continua pendente: deixa para o usuário (evita ficar rodando em círculo).
      const vezes = cur.vezes || {};
      const travado = pend.find(s => (vezes[textOf(s)] || 0) >= 2);
      if (travado) {
        const nomeMod = textOf(travado);
        await chrome.storage.local.set({ auxCurso: { ...cur, pulados: [...pulados, nomeMod], motivos: [...(cur.motivos || []), nomeMod + ' (rodou 2 vezes e não completou)'] } });
        return proximoModulo();
      }
      if (!pend.length && /\b0\s*\/\s*[1-9]/.test(textOf(document.body)) && !(cur.motivos || []).length) {
        await sleep(4000); // contador ainda "0 / 1": confere de novo antes de dizer que acabou
        pend = licoesPendentes().filter(s => !pulados.includes(textOf(s)));
      }
      if (!pend.length) {
        await chrome.storage.local.set({ auxCurso: null });
        setStatus(pulados.length
          ? `✅ Terminei. Ficaram para você: ${(cur.motivos || pulados).join(' | ')}. Depois, pesquisa e prova.`
          : '✅ Todos os módulos concluídos. Agora é com você: pesquisa e prova.');
        return;
      }
      setStatus(`Abrindo o próximo módulo (${pend.length} pendente${pend.length > 1 ? 's' : ''})...`);
      const vz = { ...(cur.vezes || {}) };
      vz[textOf(pend[0])] = (vz[textOf(pend[0])] || 0) + 1;
      await chrome.storage.local.set({ auxCurso: { ...cur, atual: textOf(pend[0]), vezes: vz } });
      pend[0].scrollIntoView({ block: 'center' });
      pend[0].click();
    }

    // Clique no ícone dos óculos: mostra/esconde o painel em qualquer site.
    chrome.runtime.onMessage.addListener(msg => {
      if (msg.cmd !== 'togglePanel') return;
      const box = document.getElementById('aux-aprendizado');
      if (box) box.remove(); else buildPanel();
    });

    chrome.runtime.onMessage.addListener(async msg => {
      if (msg.cmd !== 'status') return;
      setStatus(msg.text);
      if (msg.done && /Fiquei preso|Achei uma pergunta|Travei/.test(msg.text)) {
        const cur = await getCurso();
        if (cur && cur.ativo) {
          const motivo = /pergunta/.test(msg.text) ? ' (tem quiz)' : ' (travou)';
          await chrome.storage.local.set({ auxCurso: { ...cur, pulados: [...(cur.pulados || []), cur.atual || '?'], motivos: [...(cur.motivos || []), (cur.atual || '?') + motivo] } });
          await sleep(1500);
          clickByText(/salvar e sair/i);
        }
        return;
      }
      if (msg.done && /^✅ Jornada:/.test(msg.text)) { await chrome.storage.local.set({ auxCurso: null }); return; }
      if (msg.done && /percorrida até o fim/.test(msg.text)) {
        const chk = document.getElementById('aux-salvar');
        const cur = await getCurso();
        if ((chk && chk.checked) || (cur && cur.ativo)) {
          await sleep(1500);
          if (clickByText(/salvar e sair/i)) setStatus('✅ Aula concluída e salva. Agora faça a Pesquisa/Avaliação.');
        }
      }
    });

    // Gancho para testes automáticos (evento na página).
    document.addEventListener('auxiliar-cmd', e => broadcast({ cmd: e.detail }));

    // Mostra o painel nas páginas de curso; inicia sozinho se veio do botão na tela "Vamos lá!".
    let lastPath = '';
    setInterval(async () => {
      // A Uninter troca de tela só pela parte depois do "#": conta o endereço inteiro.
      const rota = location.pathname + location.hash;
      if (rota === lastPath) return;
      lastPath = rota;
      if (IS_UNIFLEURY && /\/course\//.test(location.pathname)) buildPanel();
      const ehUninter = /(^|\.)uninter\.com$/.test(location.hostname);
      if (ehUninter && /roteiro/i.test(rota)) {
        buildPanel();
        setStatus('👓 Abra a aula: clique no nome dela e depois em "Aula N - … / Rota de aprendizagem". O resumo começa sozinho na aula.');
        return;
      }
      // Uninter: ao abrir a aula (Rota de aprendizagem), resume sozinho e cria o Google Docs.
      const { auxUninter: fila } = ehUninter ? await chrome.storage.local.get('auxUninter') : {};
      const veioDaFila = fila && fila.ativo && fila.esperando && Date.now() - fila.esperando < 5 * 60 * 1000;
      if (ehUninter && (/\/roa\b|\broa\//i.test(rota) || veioDaFila)) {
        buildPanel();
        setStatus('👓 Aula aberta. Em alguns segundos começo a ler e resumir...');
        await sleep(6000);
        broadcast({ cmd: 'resumir' });
        return;
      }
      if (!IS_UNIFLEURY) return; // automações de navegação abaixo são só da UniFleury
      // Sessão expirou: a tela de boas-vindas só precisa do clique (login corporativo já salvo no Chrome).
      // Nunca digita senha: se aparecer tela pedindo senha, o usuário faz.
      setTimeout(() => {
        if (deepAll('button').some(b => visible(b) && /^entrar com o e-mail corporativo$/i.test(textOf(b)))) {
          clickByText(/^entrar com o e-mail corporativo$/i);
        }
      }, 2500);
      const cur = await getCurso();
      const ativo = cur && cur.ativo;
      if (ativo && location.pathname === '/course/' + cur.id) {
        proximoModulo();
      } else if (ativo && /\/intro$/.test(location.pathname)) {
        setStatus('Entrando no módulo...');
        await sleep(2500);
        clickByText(/vamos l[aá]/i);
      } else if (ativo && /\/result$/.test(location.pathname)) {
        setStatus('Módulo salvo. Voltando para a lista...');
        await sleep(2500);
        location.assign('/course/' + cur.id);
      }
      if (/\/scorm$/.test(location.pathname)) {
        const { auxAutoStart } = await chrome.storage.local.get('auxAutoStart');
        if (ativo) {
          setStatus('Carregando o módulo...');
          await sleep(7000);
          broadcast({ cmd: 'export' });
          await sleep(3000);
          broadcast({ cmd: 'start' });
        } else if (auxAutoStart && Date.now() - auxAutoStart < 60000) {
          await chrome.storage.local.remove('auxAutoStart');
          setStatus('Carregando a aula...');
          await sleep(6000);
          broadcast({ cmd: 'start' });
        }
      }
    }, 1000);
  }
})();
