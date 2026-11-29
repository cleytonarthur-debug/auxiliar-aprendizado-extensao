// Auxiliar de aprendizado - roda dentro da página da Uninter.
// Quando a extensão clica numa aula e o site tenta abrir uma janela nova, o Chrome bloqueia
// (não foi clique de pessoa). Aqui avisamos o endereço para a extensão abrir a aba ela mesma.
(() => {
  const original = window.open;
  window.open = function (url, ...resto) {
    const w = original.call(this, url, ...resto);
    if (!w && url) {
      try { window.postMessage({ auxAbrir: String(new URL(url, location.href)) }, '*'); } catch (e) { /* ignora */ }
    }
    return w;
  };
})();
