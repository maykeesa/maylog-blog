/*
  Script no <head>, para quando um arquivo do site não baixa: internet fraca, ou a página aberta bem na hora
  em que uma publicação troca os arquivos. Sem ele, a página fica só com o texto: sem cena, banda nem troca de tema,
  e o navegador pode guardar o erro e repeti-lo nas próximas visitas.
  Ele baixa de novo por cima do que o navegador guardou e, quando dá certo, recarrega a página.
*/
export const recuperar = `(function () {
  var usado = false;
  /* no máximo 3 recargas em 5 minutos, para nunca ficar em círculo; sem onde anotar, não recarrega */
  function podeRecarregar() {
    try {
      var agora = Date.now();
      var antes = JSON.parse(sessionStorage.getItem('maylog-recarga') || '[]').filter(function (t) { return agora - t < 300000; });
      if (antes.length >= 3) return false;
      sessionStorage.setItem('maylog-recarga', JSON.stringify(antes.concat(agora)));
      return true;
    } catch (e) { return false; }
  }
  function baixar(url) {
    return fetch(url, { cache: 'reload' }).then(function (r) { return r.ok; }, function () { return false; });
  }
  function tentar(vez) {
    var arquivos = [].map.call(document.querySelectorAll('script[src*="/assets/"], link[href*="/assets/"]'), function (e) { return e.src || e.href; });
    Promise.all(arquivos.map(baixar)).then(function (certos) {
      if (certos.every(Boolean)) return true;
      /* os arquivos desta versão não existem mais: vale recarregar se a página já for outra */
      return fetch(location.href, { cache: 'reload' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
        return !!html && arquivos.some(function (a) { return html.indexOf(new URL(a).pathname) < 0; });
      }).catch(function () { return false; });
    }).then(function (pronto) {
      if (pronto) { if (podeRecarregar()) location.reload(); }
      else if (vez < 5) setTimeout(function () { tentar(vez + 1); }, vez * 2000);
    });
  }
  window.addEventListener('error', function (e) {
    var el = e.target;
    var url = el && (el.src || el.href);
    if (usado || !url || !/^(SCRIPT|LINK)$/.test(el.tagName) || String(url).indexOf('/assets/') < 0) return;
    usado = true;
    setTimeout(function () { tentar(1); }, 500);
  }, true);
})();`
