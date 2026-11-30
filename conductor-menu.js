// Menu del conductor: perfil, ganancias, configuracion, guias, seguridad y politicas.
(function () {
  function hoyCero() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function mesCero() { var d = hoyCero(); d.setDate(1); return d; }
  function gano(l) { return l.reduce(function (a, p) { return a + (p.ganancia_motero_cop || 0); }, 0); }
  function desdeCuando(l, t) { return l.filter(function (p) { return new Date(p.creado_en).getTime() >= t; }); }
  function yo() { return window.__mot && window.__mot(); }
  function leer(k, def) { try { return localStorage.getItem(k) || def; } catch (e) { return def; } }
  function poner(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function coma(n) { return String(n).replace('.', ','); }

  var I = {
    plata: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.4-2.5-1.2M12 6.5v11"/>',
    moto: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17h5l3-6h-4M14 11l2 6M14 11h4"/>',
    gas: '<path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3 21h13M7 7h5M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
    ajustes: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><circle cx="12" cy="12" r="3"/>',
    guia: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 3v9l3-2 3 2V3"/>',
    escudo: '<path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    ayuda: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v5H6a2 2 0 0 1-2-2zM20 14h-3v5h1a2 2 0 0 0 2-2zM17 19c0 1.5-2 2-4 2"/>',
    persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    estrella: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
    candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    pago: '<rect x="5" y="2" width="12" height="20" rx="3"/><path d="M9 6h4M10 18h2M17 12h3v6h-3"/>',
    mapa: '<circle cx="5" cy="19" r="2"/><path d="M7 19h2a3 3 0 0 0 3-3V8a3 3 0 0 1 3-3h0M18 3a3 3 0 0 1 3 3c0 2-3 5-3 5s-3-3-3-5a3 3 0 0 1 3-3z"/>',
    compartir: '<path d="M20 12a8 8 0 1 1-8-8M14 10l6-6M15 4h5v5"/>',
    sonido: '<path d="M4 9v6h4l8 5V4L8 9zM19 9a4 4 0 0 1 0 6"/>',
    fono: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 6a2 2 0 0 1 2-2z"/>',
    doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>'
  };
  function ico(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + I[n] + '</svg>'; }
  function fila(que, icono, texto, valor, sub) {
    return '<button type="button" class="m-fila" data-abre="' + que + '">' + ico(icono) + '<span>' + texto + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (valor ? '<em>' + valor + '</em>' : '') + '<i>›</i></button>';
  }

  // ---------- Preferencias de mapa y navegacion (se guardan en este celular) ----------
  function aplicarPreferencias() {
    var nav = leer('ytl-nav', 'ambos'), tema = leer('ytl-tema', 'dia'), h = new Date().getHours();
    document.body.classList.toggle('nav-waze', nav === 'waze');
    document.body.classList.toggle('nav-gmaps', nav === 'gmaps');
    document.body.classList.toggle('mapa-noche', tema === 'noche' || (tema === 'auto' && (h >= 18 || h < 6)));
  }
  aplicarPreferencias();
  setInterval(aplicarPreferencias, 60000);

  // ---------- Pedidos y ganancias ----------
  // Entregados de este mes y de los ultimos 7 dias (que pueden empezar el mes anterior)
  function entregados() {
    var m = yo();
    if (!m) return Promise.reject(new Error('Entra como conductor.'));
    var desde = new Date(Math.min(mesCero().getTime(), Date.now() - 7 * 24 * 3600 * 1000)).toISOString();
    return sb.from('pedidos')
      .select('precio_cop,ganancia_motero_cop,forma_pago,creado_en,direccion_recogida,barrio_recogida,direccion_entrega,barrio_entrega,distancia_km')
      .eq('motero_id', m.id).eq('estado', 'entregado').gte('creado_en', desde)
      .order('creado_en', { ascending: false })
      .then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }

  // Meta del dia: la define el conductor y se guarda en este celular
  var ganadoHoy = 0;
  function pintarMeta() {
    var meta = parseInt(leer('ytl-meta', ''), 10), c = $('g-meta');
    var barra = meta > 0 ? '<div class="meta-barra"><i style="width:' + Math.min(100, Math.round(ganadoHoy / meta * 100)) + '%"></i></div><span>' +
      (ganadoHoy >= meta ? '¡Cumpliste tu meta de ' + fmt(meta) + '!' : 'Llevas ' + fmt(ganadoHoy) + ' de tu meta de ' + fmt(meta)) + '</span>' : '';
    c.innerHTML = barra + '<button type="button" class="meta-b">' + (meta > 0 ? 'Cambiar meta diaria' : 'Definir meta diaria') + '</button>';
    c.querySelector('.meta-b').onclick = function () {
      c.innerHTML = '<div class="meta-f"><input type="number" inputmode="numeric" min="0" step="1000" placeholder="Ej. 60000" aria-label="Meta diaria en pesos"><button type="button">Guardar</button></div><span>Deja vacío para quitar la meta.</span>';
      var i = c.querySelector('input'); if (meta > 0) i.value = meta; i.focus();
      c.querySelector('button').onclick = function () { poner('ytl-meta', parseInt(i.value, 10) > 0 ? String(parseInt(i.value, 10)) : ''); pintarMeta(); };
    };
  }

  function pintar(filas) {
    var hoy = desdeCuando(filas, hoyCero().getTime());
    var gHoy = gano(hoy), cobro = 0, gSem = gano(desdeCuando(filas, Date.now() - 7 * 24 * 3600 * 1000));
    hoy.forEach(function (p) { cobro += (p.precio_cop || 0); });
    ganadoHoy = gHoy; pintarMeta();
    $('g-mes').textContent = fmt(gano(desdeCuando(filas, mesCero().getTime())));
    $('g-hoy').textContent = fmt(gHoy);
    $('g-n').textContent = hoy.length
      ? (hoy.length === 1 ? '1 mandado entregado' : hoy.length + ' mandados entregados')
      : 'Todavía no has entregado nada hoy';
    $('g-cobro').textContent = fmt(cobro);
    $('g-deuda').textContent = fmt(cobro - gHoy);
    $('g-sem').textContent = fmt(gSem);
    $('g-lista').innerHTML = hoy.length ? hoy.map(function (p) {
      var h = new Date(p.creado_en).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
      var pago = p.forma_pago === 'nequi' ? 'Nequi' : 'Efectivo';
      return '<div class="gan-it"><div class="t"><span>' + h + ' · ' + esc(pago) + '</span><span>' + fmt(p.ganancia_motero_cop || 0) + '</span></div>' +
             '<div class="s">' + esc(p.direccion_entrega || '') + (p.barrio_entrega ? ', ' + esc(p.barrio_entrega) : '') +
             ' · cobraste ' + fmt(p.precio_cop || 0) + '</div></div>';
    }).join('') : '<div class="gan-vacio">Cuando entregues tu primer mandado de hoy, aparece aquí.</div>';
  }

  // Deuda total con Ya te llega (comisiones - abonos), segun la base. El conductor solo la ve.
  function cartera() {
    sb.rpc('mi_cartera').then(function (r) {
      var c = r && !r.error && r.data && r.data[0];
      if (!c) { $('g-cartera').textContent = '—'; $('g-lim').textContent = ''; return; }
      $('g-cartera').textContent = fmt(c.saldo);
      $('g-lim').textContent = c.limite == null ? 'Sin límite configurado'
        : (c.bloqueado ? 'Llegaste a tu límite de ' + fmt(c.limite) + ': abona para seguir recibiendo pedidos'
                       : 'Tu límite es ' + fmt(c.limite) + (c.pct != null ? ' (vas en ' + c.pct + '%)' : ''));
    }, function () {});
  }
  window.__cartera = cartera;

  function abrirGanancias() {
    var m = yo(); if (!m) return;
    $('g-tit').textContent = 'Ganancias de hoy (' + new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + ')';
    $('g-nequi').textContent = tapar.celular(m.nequi);
    $('gan').classList.remove('oculto'); $('gan').scrollTop = 0;
    pintarMeta(); cartera();
    entregados().then(pintar, function (e) { $('g-lista').innerHTML = '<div class="gan-vacio">' + esc(errMsg(e)) + '</div>'; });
  }

  // ---------- Pantalla principal del menu ----------
  function calificacion() {
    return sb.rpc('mi_calificacion').then(function (r) { return r && !r.error && r.data && r.data[0]; }, function () { return null; });
  }
  $('menu-lista').innerHTML = fila('ganancias', 'plata', 'Ganancias') + fila('recorridos', 'moto', 'Mis recorridos') + fila('configuracion', 'ajustes', 'Configuración') +
    fila('guias', 'guia', 'Guías y consejos') + fila('seguridad', 'escudo', 'Centro de seguridad') + fila('ayuda', 'ayuda', 'Ayuda');
  [['a-gan', 'plata'], ['a-rec', 'moto'], ['a-gas', 'gas']].forEach(function (a) { $(a[0]).insertAdjacentHTML('afterbegin', ico(a[1])); });
  window.__pintarMenu = function () {
    var m = yo(); if (!m) return;
    $('menu-c').textContent = m.nombre;
    fotoPerfil.pintar($('menu-foto'), m.foto_perfil, m.nombre);
    calificacion().then(function (x) { $('menu-cal').textContent = (x && x.total) ? '★ ' + coma(x.promedio) : '★ Nuevo'; });
    entregados().then(function (l) {
      var hoy = desdeCuando(l, hoyCero().getTime());
      $('menu-hoy').textContent = fmt(gano(hoy)); $('menu-hoy-n').textContent = hoy.length;
      $('menu-mes-n').textContent = desdeCuando(l, mesCero().getTime()).length;
    }, function () {});
  };

  // ---------- Pantallas ----------
  var TITULOS = { configuracion: 'Configuración', perfil: 'Mi perfil', moto: 'Mi moto', pagos: 'Preferencias de pago', mapa: 'Mapa y navegación',
                  ubicacion: 'Compartir mi ubicación', sonido: 'Sonido', contacto: 'Preferencias de contacto', politicas: 'Políticas de uso',
                  recorridos: 'Mis recorridos', calificacion: 'Mi calificación', clave: 'Contraseña', ayuda: 'Ayuda', guias: 'Guías y consejos', seguridad: 'Centro de seguridad' };
  function dato(n, v) { return '<div class="pf-dato"><span>' + n + '</span><b>' + esc(v || '—') + '</b></div>'; }
  function vence(x) {
    if (!x) return 'sin fecha';
    var ok = new Date(x + 'T00:00:00') >= hoyCero();
    return (ok ? 'hasta ' : 'VENCIDO ') + x.split('-').reverse().join('/');
  }
  var esCelular = function (v) { return /^3\d{9}$/.test(v); };
  function editar(caja, m, alGuardar, campos) { editarDatos({ caja: caja, tabla: 'moteros', fila: m, alGuardar: alGuardar, campos: campos }); }
  function elegir(caja, clave, def) {   // botones con data-v: marca el elegido y lo guarda
    var bs = caja.querySelectorAll('[data-v]');
    function marcar() { var v = leer(clave, def); bs.forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); }); }
    bs.forEach(function (b) { b.onclick = function () { poner(clave, b.dataset.v); marcar(); aplicarPreferencias(); }; });
    marcar();
  }

  var PANTALLAS = {
    configuracion: function (c) {
      c.innerHTML = '<div class="m-sec">Sobre mí</div>' + fila('perfil', 'persona', 'Mi perfil') + fila('calificacion', 'estrella', 'Mi calificación') + fila('clave', 'candado', 'Contraseña') +
        '<div class="m-sec">Opciones de trabajo</div>' + fila('moto', 'moto', 'Mi moto') + fila('pagos', 'pago', 'Preferencias de pago') + fila('mapa', 'mapa', 'Mapa y navegación') +
        fila('ubicacion', 'compartir', 'Compartir mi ubicación') + fila('sonido', 'sonido', 'Sonido') + fila('contacto', 'fono', 'Preferencias de contacto') +
        '<div class="m-sec">Legal</div>' + fila('politicas', 'doc', 'Políticas de uso', '', 'Ya te llega Conductor') +
        '<button type="button" class="m-salir">Cerrar sesión</button>';
      c.querySelector('.m-salir').onclick = salir;
    },
    perfil: function (c, m) {
      c.innerHTML = '<div id="p-cab"></div><p class="o-txt">Tu foto la ve el cliente mientras llevas su pedido.</p><div id="p-datos"></div>' +
        '<p class="o-txt">Para cambiar tu nombre o tu cédula escríbenos por Ayuda.</p><h3 class="gan-h">Actualizar mi dirección</h3><div id="p-editar"></div>';
      fotoPerfil.cabecera({ caja: $('p-cab'), tabla: 'moteros', fila: m, userId: window.__user().id, detalle: 'Conductor de Ya te llega', alCambiar: window.__pintarMenu });
      function datos() {
        $('p-datos').innerHTML = dato('Correo', tapar.correo(window.__user().email)) + dato('Cédula', tapar.cedula(m.cedula)) +
          dato('Dirección', tapar.direccion(m.direccion, m.ciudad)) + dato('Barrio', m.barrio);
      }
      datos();
      editar($('p-editar'), m, datos, [
        ['direccion', 'Dirección de residencia', function (v) { return v.length >= 5; }, 'Escribe la dirección completa.'],
        ['barrio', 'Barrio', function (v) { return v.length >= 3; }, 'Escribe el barrio.'],
        ['ciudad', 'Ciudad', function (v) { return v.length >= 3; }, 'Escribe la ciudad.']]);
    },
    moto: function (c, m) {
      c.innerHTML = dato('Placa', m.placa) + dato('Marca', m.marca) + dato('Modelo', m.modelo) + dato('Color', m.color) +
        '<h3 class="gan-h">Documentos</h3>' + dato('Licencia', vence(m.licencia_vence)) + dato('SOAT', m.soat_vence ? vence(m.soat_vence) : 'con foto') +
        dato('Tecnomecánica', m.tecnomecanica_vence ? vence(m.tecnomecanica_vence) : 'sin fecha') +
        '<p class="o-txt">Para cambiar de moto o renovar un documento escríbenos por Ayuda.</p>' + fila('ayuda', 'ayuda', 'Escribir a Ayuda');
    },
    pagos: function (c, m) {
      c.innerHTML = '<p class="o-txt">El cliente escoge cómo pagarte: en <b>efectivo</b> o a tu <b>Nequi</b>. Cada pedido te dice cuál es. La comisión de Ya te llega la ves en Ganancias.</p>' +
        '<div id="pg-d"></div><h3 class="gan-h">Cambiar mi Nequi</h3><div id="pg-e"></div>';
      function datos() { $('pg-d').innerHTML = dato('Mi Nequi', tapar.celular(m.nequi)); }
      datos();
      editar($('pg-e'), m, datos, [['nequi', 'Número de Nequi', esCelular, 'El Nequi tiene 10 números y empieza por 3.']]);
    },
    contacto: function (c, m) {
      c.innerHTML = '<p class="o-txt">El cliente puede llamarte o escribirte por WhatsApp <b>solo mientras llevas su pedido</b>. Ya te llega te contacta a este mismo número.</p>' +
        '<div id="ct-d"></div><h3 class="gan-h">Cambiar mi celular</h3><div id="ct-e"></div>';
      function datos() { $('ct-d').innerHTML = dato('Mi celular', tapar.celular(m.celular)); }
      datos();
      editar($('ct-e'), m, datos, [['celular', 'Celular', esCelular, 'El celular tiene 10 números y empieza por 3.']]);
    },
    mapa: function (c) {
      c.innerHTML = '<h3 class="gan-h">App para navegar</h3><div id="mp-nav">' +
        [['ambos', 'Mostrar las dos'], ['gmaps', 'Google Maps'], ['waze', 'Waze']].map(function (o) { return '<button type="button" class="o-op" data-v="' + o[0] + '"><span>' + o[1] + '</span></button>'; }).join('') +
        '</div><h3 class="gan-h">Tema del mapa</h3><div class="o-seg3" id="mp-tema"><button type="button" data-v="auto">Automático</button><button type="button" data-v="dia">Día</button><button type="button" data-v="noche">Noche</button></div>' +
        '<p class="o-txt">Automático pone el mapa oscuro de 6 p. m. a 6 a. m.</p>';
      elegir($('mp-nav'), 'ytl-nav', 'ambos'); elegir($('mp-tema'), 'ytl-tema', 'dia');
    },
    sonido: function (c) {
      c.innerHTML = '<button type="button" class="o-sw" id="so-sw"><span>Sonido de pedidos y avisos</span><i></i></button>' +
        '<p class="o-txt">La app usa el volumen que tenga tu celular.</p><button type="button" class="pf-b" id="so-probar">Probar sonido</button>';
      function pintarSw() { $('so-sw').classList.toggle('on', !estaMudo()); $('so-sw').setAttribute('aria-pressed', !estaMudo()); $('so-probar').disabled = estaMudo(); }
      $('so-sw').onclick = function () { ponerMudo(!estaMudo()); if (!estaMudo()) prepararSonido(); pintarSw(); };
      $('so-probar').onclick = function () { prepararSonido(); setTimeout(sonarAlerta, 150); };
      pintarSw();
    },
    ubicacion: function (c, m) {
      c.innerHTML = '<p class="o-txt">Envía a alguien de confianza dónde estás <b>en este momento</b>, con la placa de tu moto. No se actualiza sola: para seguirte en vivo usa «Ubicación en tiempo real» de WhatsApp.</p>' +
        '<div class="pf-f"><label>Celular de tu contacto de confianza (opcional)</label><input type="tel" id="ub-cel" inputmode="numeric" maxlength="10" placeholder="3001234567"></div>' +
        '<a class="pf-b apagado" id="ub-wa" target="_blank" rel="noopener">Buscando tu ubicación…</a><button type="button" class="pf-l" id="ub-otra" style="display:none">Compartir con otra app</button><div class="pf-msg" id="ub-msg" role="status"></div>';
      var texto = '', inp = $('ub-cel'), a = $('ub-wa');
      inp.value = leer('ytl-confianza', '');
      function enlace() {
        if (!texto) return;
        var n = inp.value.replace(/\D/g, '');
        a.href = 'https://wa.me/' + (esCelular(n) ? '57' + n : '') + '?text=' + encodeURIComponent(texto);
      }
      inp.oninput = function () { var n = inp.value.replace(/\D/g, ''); if (esCelular(n) || !n) poner('ytl-confianza', n); enlace(); };
      function listo(p) {
        if (!a.isConnected) return;
        texto = 'Soy ' + m.nombre + ', conductor de Ya te llega. Moto ' + [m.placa, m.marca, m.color].filter(Boolean).join(' ') +
          '. Estoy aquí ahora: https://maps.google.com/?q=' + p[0].toFixed(6) + ',' + p[1].toFixed(6);
        a.classList.remove('apagado'); a.textContent = 'Compartir por WhatsApp'; enlace();
        if (navigator.share) { $('ub-otra').style.display = 'block'; $('ub-otra').onclick = function () { navigator.share({ text: texto }).catch(function () {}); }; }
      }
      function sin() { if (!a.isConnected) return; a.textContent = 'Compartir por WhatsApp'; $('ub-msg').textContent = 'No se pudo saber dónde estás. Activa el permiso de ubicación y vuelve a entrar aquí.'; }
      var ya = window.__pos && window.__pos();
      if (ya) listo(ya);
      else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(function (g) { listo([g.coords.latitude, g.coords.longitude]); }, sin, { enableHighAccuracy: true, timeout: 12000 });
      else sin();
    },
    seguridad: function (c) {
      c.innerHTML = '<a class="o-sos" href="tel:123">🚨 Emergencia: llamar al 123</a>' + fila('ubicacion', 'compartir', 'Compartir mi ubicación') + fila('ayuda', 'ayuda', 'Reportar un problema') +
        '<h3 class="gan-h">Consejos</h3><ul class="o-doc">' + TEXTOS_CONDUCTOR.seguridad.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
    },
    guias: function (c) {
      c.innerHTML = TEXTOS_CONDUCTOR.guias.map(function (g) { return '<details class="o-guia"><summary>' + g[0] + '</summary><div>' + g[1] + '</div></details>'; }).join('') + fila('politicas', 'doc', 'Políticas de uso');
    },
    politicas: function (c) { c.innerHTML = '<div class="o-doc"><h3>Políticas de uso de Ya te llega Conductor</h3>' + TEXTOS_CONDUCTOR.politicas + '</div>'; },
    recorridos: function (c) {
      c.innerHTML = '<div class="gan-vacio">Cargando…</div>';
      entregados().then(function (l) {
        var hoy = desdeCuando(l, hoyCero().getTime()), mes = desdeCuando(l, mesCero().getTime());
        var km = mes.reduce(function (a, p) { return a + (Number(p.distancia_km) || 0); }, 0);
        function caja(n, v) { return '<div><small>' + n + '</small><b>' + v + '</b></div>'; }
        c.innerHTML = '<div class="pf-cifras">' + caja('Pedidos hoy', hoy.length) + caja('Pedidos este mes', mes.length) +
          caja('Kilómetros del mes', coma(Math.round(km * 10) / 10)) + caja('Ganaste este mes', fmt(gano(mes))) + '</div>' +
          '<h3 class="gan-h">Recorridos del mes</h3>' + (mes.length ? mes.map(function (p) {
            var d = new Date(p.creado_en);
            return '<div class="gan-it"><div class="t"><span>' + d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) + '</span><span>' + fmt(p.ganancia_motero_cop || 0) + '</span></div>' +
              '<div class="s">' + esc(p.barrio_recogida || p.direccion_recogida) + ' → ' + esc(p.barrio_entrega || p.direccion_entrega) +
              (p.distancia_km ? ' · ' + coma(p.distancia_km) + ' km' : '') + ' · ' + (p.forma_pago === 'nequi' ? 'Nequi' : 'Efectivo') + '</div></div>';
          }).join('') : '<div class="gan-vacio">Todavía no tienes recorridos este mes.</div>');
      }, function (e) { c.innerHTML = '<div class="gan-vacio">' + esc(errMsg(e)) + '</div>'; });
    },
    calificacion: function (c) {
      c.innerHTML = '<div class="gan-vacio">Cargando…</div>';
      calificacion().then(function (x) {
        c.innerHTML = (x && x.total) ? '<div class="gan-caja"><small>Tu promedio</small><b>★ ' + coma(x.promedio) + '</b><span>de 5 · ' + x.total + (x.total === 1 ? ' calificación' : ' calificaciones') + ' de clientes</span></div>' +
          '<p class="o-txt">Sube tu calificación llegando a tiempo, cuidando el pedido y tratando bien al cliente.</p>'
          : '<div class="gan-vacio">Todavía no tienes calificaciones. Aparecen cuando los clientes te califican.</div>';
      });
    },
    clave: function (c, m) { claveForm(c, { correo: window.__user().email, celular: m.celular }); },
    ayuda: function (c) {
      c.innerHTML = '<div class="pf-f"><p>¿Tienes un problema? Escríbenos y te contactamos a tu celular.</p>' +
        '<label>¿Sobre qué es?</label><select id="ac-tipo"><option>Problema con un pedido</option><option>Pagos o mi deuda</option><option>Mis datos o documentos</option><option>Problema con la app</option><option>Seguridad</option><option>Otro</option></select>' +
        '<label>Cuéntanos qué pasó</label><textarea id="ac-det" rows="4" maxlength="1000"></textarea><button type="button" class="pf-b" id="ac-ok">Enviar mensaje</button><div class="pf-msg" id="ac-msg" role="status"></div></div>';
      $('ac-ok').onclick = function () {
        var b = this, det = $('ac-det').value.trim(), msg = $('ac-msg');
        msg.className = 'pf-msg';
        if (det.length < 5) { msg.textContent = 'Cuéntanos un poco más de lo que pasó.'; return; }
        b.disabled = true; msg.textContent = 'Enviando…';
        function mal() { b.disabled = false; msg.textContent = 'No se pudo enviar. Revisa tu internet e inténtalo de nuevo.'; }
        sb.rpc('pedir_ayuda_conductor', { p_tipo: $('ac-tipo').value, p_detalle: det }).then(function (r) {
          if (!r.error && r.data === 'ok') { b.disabled = false; $('ac-det').value = ''; msg.className = 'pf-msg bien'; msg.textContent = '✓ Recibimos tu mensaje. Te contactamos pronto.'; }
          else if (!r.error && r.data === 'limite') msg.textContent = 'Ya nos enviaste varios mensajes hoy. Te contactamos pronto.';
          else mal();
        }, mal);
      };
    }
  };

  // ---------- Entrar y volver ----------
  var pila = [];
  function mostrar() {
    var que = pila[pila.length - 1];
    if (!que) { $('hoja').classList.add('oculto'); $('hoja-c').innerHTML = ''; return; }
    $('hoja-t').textContent = TITULOS[que];
    $('hoja').classList.remove('oculto'); $('hoja').scrollTop = 0;
    PANTALLAS[que]($('hoja-c'), yo());
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-abre]');
    if (!b) return;
    var que = b.dataset.abre;
    if (que !== 'politicas' && !yo()) return;   // las politicas se leen tambien al registrarse
    if (que === 'ganancias') { abrirGanancias(); return; }
    pila.push(que); mostrar();
  });
  $('hoja-x').addEventListener('click', function () { pila.pop(); mostrar(); });
  $('gan-x').addEventListener('click', function () { $('gan').classList.add('oculto'); });
  $('menu-x').addEventListener('click', function () { $('menu').classList.add('oculto'); });
  // Si entra un pedido, el menu se quita para que lo vea
  window.__cerrarMenu = function () { pila = []; mostrar(); $('gan').classList.add('oculto'); $('menu').classList.add('oculto'); };

  // Mientras espera pedidos: aviso si va cerca del limite o ya llego (cada minuto)
  function avisoLimite() {
    var espera = $('v-espera');
    if (!espera || espera.classList.contains('oculto') || document.hidden) return;
    sb.rpc('mi_cartera').then(function (r) {
      var x = r && !r.error && r.data && r.data[0], m = $('esp-msg');
      if (!x || !m) return;
      if (x.bloqueado) m.textContent = 'Llegaste a tu límite de deuda (' + fmt(x.saldo) + '). No te entran pedidos nuevos hasta que abones a Ya te llega.';
      else if (x.alerta) m.textContent = 'Vas en ' + x.pct + '% de tu límite de deuda (' + fmt(x.saldo) + ' de ' + fmt(x.limite) + '). Abona pronto para no quedar bloqueado.';
      else if (/límite de deuda/.test(m.textContent)) m.textContent = '';
    }, function () {});
  }
  setInterval(avisoLimite, 60000);
  // Y apenas aparece la pantalla de espera
  if (window.MutationObserver && $('v-espera')) new MutationObserver(function () { if (!$('v-espera').classList.contains('oculto')) setTimeout(avisoLimite, 300); })
    .observe($('v-espera'), { attributes: true, attributeFilter: ['class'] });
})();
