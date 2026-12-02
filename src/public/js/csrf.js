(function () {
  function obtenerTokenCsrf() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  function inyectarEnFormulario(form) {
    if (!form || !form.tagName || form.tagName !== 'FORM') return;
    var metodo = (form.getAttribute('method') || 'GET').toUpperCase();
    if (metodo === 'GET' || metodo === 'HEAD' || metodo === 'OPTIONS') return;

    var token = obtenerTokenCsrf();
    if (!token) return;

    var input = form.querySelector('input[name="_csrf"]');
    if (!input) {
      input = document.createElement('input');
      input.type = 'hidden';
      input.name = '_csrf';
      form.appendChild(input);
    }
    input.value = token;
  }

  function inyectarEnTodosLosFormularios(raiz) {
    var contenedor = raiz && raiz.querySelectorAll ? raiz : document;
    var formularios = contenedor.querySelectorAll('form');
    for (var i = 0; i < formularios.length; i++) {
      inyectarEnFormulario(formularios[i]);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    inyectarEnTodosLosFormularios(document);
  });

  document.addEventListener(
    'submit',
    function (event) {
      inyectarEnFormulario(event.target);
    },
    true
  );

  document.addEventListener('htmx:afterSwap', function (event) {
    inyectarEnTodosLosFormularios(event.target);
  });

  document.addEventListener('htmx:configRequest', function (event) {
    var token = obtenerTokenCsrf();
    if (token && event.detail && event.detail.headers) {
      event.detail.headers['X-CSRF-Token'] = token;
    }
  });

  if (typeof window.fetch === 'function') {
    var fetchOriginal = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var opciones = init ? Object.assign({}, init) : {};
      var metodo = (
        opciones.method ||
        (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
      ).toUpperCase();

      var urlStr =
        typeof input === 'string'
          ? input
          : typeof Request !== 'undefined' && input instanceof Request
            ? input.url
            : String(input);

      var esMismoOrigen = true;
      try {
        var parsed = new URL(urlStr, window.location.origin);
        esMismoOrigen = parsed.origin === window.location.origin;
      } catch (_e) {
        esMismoOrigen = true;
      }

      if (esMismoOrigen && metodo !== 'GET' && metodo !== 'HEAD' && metodo !== 'OPTIONS') {
        var token = obtenerTokenCsrf();
        if (token) {
          var headers = new Headers(opciones.headers || (input instanceof Request ? input.headers : undefined));
          if (!headers.has('X-CSRF-Token')) {
            headers.set('X-CSRF-Token', token);
          }
          opciones.headers = headers;
        }
      }

      return fetchOriginal(input, opciones);
    };
  }
})();
