// Auxiliar de aprendizado - roda dentro da página do NotebookLM (Gemini Notebook).
// O site só aceita vídeo pela janela "Enviar arquivos". Quando a extensão tem um vídeo pronto,
// em vez de abrir a janela do Windows, entregamos o arquivo direto (nenhuma janela aparece).
(() => {
  let arquivo = null;

  window.addEventListener('message', async e => {
    if (e.source !== window || !e.data || !e.data.auxPrepararVideo) return;
    const { url, nome } = e.data.auxPrepararVideo;
    try {
      const b = await (await fetch(url)).blob();
      arquivo = new File([b], nome, { type: b.type || 'video/mp4' });
      window.postMessage({ auxVideoPronto: true, tamanho: b.size }, '*');
    } catch (err) {
      arquivo = null;
      window.postMessage({ auxVideoPronto: false, erro: String(err) }, '*');
    }
  });

  const ehArquivo = el => arquivo && el instanceof HTMLInputElement && el.type === 'file';
  const entrega = inp => {
    const dt = new DataTransfer();
    dt.items.add(arquivo);
    arquivo = null;
    inp.files = dt.files;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    window.postMessage({ auxVideoEntregue: true }, '*');
  };

  const clickOriginal = HTMLElement.prototype.click;
  HTMLElement.prototype.click = function () { if (ehArquivo(this)) return entrega(this); return clickOriginal.call(this); };
  const pickerOriginal = HTMLInputElement.prototype.showPicker;
  if (pickerOriginal) HTMLInputElement.prototype.showPicker = function () { if (ehArquivo(this)) return entrega(this); return pickerOriginal.call(this); };
  const criarOriginal = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, ...resto) {
    const el = criarOriginal.call(this, tag, ...resto);
    if (String(tag).toLowerCase() === 'input') {
      const c = el.click;
      el.click = function () { if (ehArquivo(el)) return entrega(el); return c.call(el); };
    }
    return el;
  };
})();
