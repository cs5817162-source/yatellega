// Perfil: foto, datos tapados y contraseña. Lo usan las pantallas de prueba.
// Al pasar a produccion hay que agregar <script src="perfil.js"></script>
// despues de ytl.js en cliente.html y conductor.html.
(function () {
  var css = document.createElement('style');
  css.textContent =
    '.foto-c{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;overflow:hidden;background:#FBEBD3;color:#7A2E0A;font-weight:800;}' +
    '.foto-c img{width:100%;height:100%;object-fit:cover;display:block;}' +
    '.pf-cab{display:flex;gap:14px;align-items:center;margin-bottom:12px;} .pf-cab .foto-c{width:76px;height:76px;font-size:30px;}' +
    '.pf-cab b{display:block;font-size:19px;line-height:1.25;} .pf-cab small{display:block;color:#6B7280;font-size:14px;margin-top:2px;}' +
    '.pf-foto{display:inline-block;margin-top:6px;border:1.5px solid #E8590C;color:#E8590C;background:#fff;border-radius:10px;padding:7px 12px;font-size:14px;font-weight:700;cursor:pointer;}' +
    '.pf-foto input{display:none;}' +
    '.pf-msg{font-size:14px;font-weight:600;min-height:18px;margin-top:6px;color:#B91C1C;} .pf-msg.bien{color:#166534;}' +
    '.pf-f label{display:block;font-weight:600;font-size:14px;margin:10px 0 4px;}' +
    '.pf-f input,.pf-f select,.pf-f textarea{width:100%;box-sizing:border-box;border:1.5px solid #D1D5DB;border-radius:12px;padding:11px;font-size:16px;font-family:inherit;background:#fff;}' +
    '.pf-b{display:block;width:100%;margin-top:12px;border:0;background:#E8590C;color:#fff;border-radius:12px;padding:13px;font-size:16px;font-weight:700;cursor:pointer;font-family:inherit;}' +
    '.pf-b:disabled{opacity:.6;} .pf-l{display:block;width:100%;margin-top:10px;border:0;background:transparent;color:#E8590C;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit;}' +
    '.pf-dato{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #F1EFE8;font-size:15px;} .pf-dato span{color:#6B7280;} .pf-dato b{text-align:right;}' +
    '.pf-cifras{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;} .pf-cifras div{border:1px solid #E5E7EB;border-radius:14px;padding:12px;background:#fff;}' +
    '.pf-cifras small{display:block;color:#6B7280;font-size:13px;} .pf-cifras b{display:block;font-size:24px;font-weight:800;margin-top:2px;}' +
    '.pf-est button{border:0;background:transparent;font-size:34px;color:#D1D5DB;cursor:pointer;padding:0 4px;} .pf-est button.on{color:#F59E0B;}';
  document.head.appendChild(css);

  // ---------- Datos tapados ----------
  function equis(n) { return new Array(Math.max(0, n) + 1).join('x'); }
  function pista(t, deja) { t = String(t || ''); var d = Math.min(deja, t.length); return t.slice(0, d) + equis(t.length - d); }
  var tapar = {
    // "carlos@gmail.com" -> "caxxxx@gxxxx.com": solo se ven las iniciales
    correo: function (t) {
      var s = String(t || ''), i = s.indexOf('@');
      if (i < 1) return equis(s.length);
      var dom = s.slice(i + 1), p = dom.indexOf('.');
      return pista(s.slice(0, i), 2) + '@' + (p < 0 ? pista(dom, 1) : pista(dom.slice(0, p), 1) + dom.slice(p));
    },
    celular: function (t) { var d = String(t || '').replace(/\D/g, ''); return d.length < 4 ? equis(d.length) : d.slice(0, 3) + ' ' + equis(d.length - 3); },
    cedula: function (t) { var d = String(t || ''); return equis(d.length - 3) + d.slice(-3); },
    direccion: function (d, ciudad) { var p = String(d || '').trim().split(/\s+/), a = p.shift() || ''; return a + (p.length ? ' ' + equis(Math.min(8, p.join('').length)) : '') + (ciudad ? ', ' + ciudad : ''); }
  };
  window.tapar = tapar;

  // ---------- Foto de perfil ----------
  var enlaces = {};   // ruta -> enlace firmado (dura 1 hora)
  function enlace(ruta) {
    if (!ruta) return Promise.resolve(null);
    var g = enlaces[ruta];
    if (g && Date.now() - g.t < 50 * 60000) return Promise.resolve(g.u);
    return sb.storage.from('documentos').createSignedUrl(ruta, 3600).then(function (r) {
      if (r.error || !r.data) return null;
      enlaces[ruta] = { u: r.data.signedUrl, t: Date.now() };
      return r.data.signedUrl;
    }, function () { return null; });
  }
  function circulo(el, url, nombre) {
    el.textContent = '';
    if (url) { var i = document.createElement('img'); i.alt = 'Foto de ' + (nombre || 'perfil'); i.src = url; el.appendChild(i); }
    else el.textContent = String(nombre || '?').trim().charAt(0).toUpperCase();
  }
  // Recorta al centro y reduce a 600 px: se ve bien y gasta pocos datos
  function cuadrada(file) {
    return new Promise(function (ok, mal) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var l = Math.min(img.width, img.height), t = Math.min(600, l), c = document.createElement('canvas');
        c.width = c.height = t;
        c.getContext('2d').drawImage(img, (img.width - l) / 2, (img.height - l) / 2, l, l, 0, 0, t, t);
        c.toBlob(function (b) { URL.revokeObjectURL(url); if (b) ok(b); else mal(); }, 'image/jpeg', 0.8);
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(); };
      img.src = url;
    });
  }
  window.fotoPerfil = {
    pintar: function (el, ruta, nombre) {
      circulo(el, null, nombre);
      enlace(ruta).then(function (u) { if (u) circulo(el, u, nombre); });
    },
    // Cabecera con foto, nombre y boton para cambiarla.
    // o = { caja, tabla, fila (se actualiza), userId, detalle, alCambiar }
    cabecera: function (o) {
      o.caja.innerHTML = '<div class="pf-cab"><span class="foto-c"></span><div><b></b><small></small>' +
        '<label class="pf-foto">📷 ' + (o.fila.foto_perfil ? 'Cambiar foto' : 'Poner mi foto') + '<input type="file" accept="image/*"></label></div></div><div class="pf-msg" role="status"></div>';
      var c = o.caja.querySelector('.foto-c'), msg = o.caja.querySelector('.pf-msg'), inp = o.caja.querySelector('input');
      o.caja.querySelector('b').textContent = o.fila.nombre || '';
      o.caja.querySelector('small').textContent = o.detalle || '';
      window.fotoPerfil.pintar(c, o.fila.foto_perfil, o.fila.nombre);
      inp.onchange = function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        msg.className = 'pf-msg'; msg.textContent = 'Subiendo tu foto…';
        function mal() { msg.textContent = 'No se pudo guardar la foto. Revisa tu internet e inténtalo con otra.'; }
        cuadrada(f).then(function (blob) {
          var ruta = o.userId + '/perfil-' + Date.now() + '.jpg';
          return sb.storage.from('documentos').upload(ruta, blob, { contentType: 'image/jpeg' }).then(function (r) {
            if (r.error) throw r.error;
            return sb.from(o.tabla).update({ foto_perfil: ruta }).eq('id', o.fila.id).then(function (u) {
              if (u.error) throw u.error;
              o.fila.foto_perfil = ruta;
              window.fotoPerfil.cabecera(o);
              var m = o.caja.querySelector('.pf-msg'); m.className = 'pf-msg bien'; m.textContent = '✓ Foto guardada.';
              if (o.alCambiar) o.alCambiar();
            });
          });
        }).catch(mal);
      };
    },
    // Foto de la otra persona del pedido en curso (la entrega el servidor)
    dePedido: function (id) {
      return sb.rpc('foto_contraparte', { p_id: id }).then(function (r) { return r && !r.error ? enlace(r.data) : null; }, function () { return null; });
    }
  };

  // ---------- Editar mis datos ----------
  // o = { caja, tabla, fila, campos: [[columna, etiqueta, validar, error]], alGuardar }
  window.editarDatos = function (o) {
    o.caja.innerHTML = '<div class="pf-f">' + o.campos.map(function (c, k) {
      return '<label>' + c[1] + '</label><input type="' + (c[0] === 'celular' || c[0] === 'nequi' ? 'tel' : 'text') + '" data-k="' + k + '">';
    }).join('') + '<small style="display:block;color:#6B7280;margin-top:8px">Llena solo lo que quieras cambiar.</small>' +
      '<button type="button" class="pf-b">Guardar cambios</button><div class="pf-msg" role="status"></div></div>';
    var b = o.caja.querySelector('.pf-b'), msg = o.caja.querySelector('.pf-msg');
    b.onclick = function () {
      var cambios = {}, error = '';
      o.caja.querySelectorAll('input[data-k]').forEach(function (i) {
        var c = o.campos[+i.dataset.k], v = i.value.trim();
        if (!v) return;
        if (!c[2](v)) { error = error || c[3]; return; }
        cambios[c[0]] = v;
      });
      msg.className = 'pf-msg';
      if (error) { msg.textContent = error; return; }
      if (!Object.keys(cambios).length) { msg.textContent = 'No has escrito ningún cambio.'; return; }
      b.disabled = true; msg.textContent = 'Guardando…';
      function mal() { b.disabled = false; msg.textContent = 'No se pudo guardar. Revisa tu internet.'; }
      sb.from(o.tabla).update(cambios).eq('id', o.fila.id).then(function (r) {
        if (r.error) { mal(); return; }
        Object.keys(cambios).forEach(function (k) { o.fila[k] = cambios[k]; });
        o.caja.querySelectorAll('input').forEach(function (i) { i.value = ''; });
        b.disabled = false; msg.className = 'pf-msg bien'; msg.textContent = '✓ Datos guardados.';
        if (o.alGuardar) o.alGuardar();
      }, mal);
    };
  };

  // ---------- Contraseña ----------
  // Cambiar: contraseña actual + ultimos 4 del celular + nueva, y codigo al correo.
  function esperar(e) { return /rate|seconds|many/i.test((e && e.message) || ''); }
  window.claveForm = function (caja, o) {   // o = { correo, celular }
    caja.innerHTML = '<div class="pf-f"><div data-p="1"><label>Contraseña actual</label><input type="password" data-i="act" autocomplete="current-password">' +
      '<label>Últimos 4 dígitos de tu celular</label><input type="tel" data-i="cel" inputmode="numeric" maxlength="4">' +
      '<label>Contraseña nueva</label><input type="password" data-i="n1" autocomplete="new-password" placeholder="Mínimo 6 caracteres">' +
      '<label>Repite la contraseña nueva</label><input type="password" data-i="n2" autocomplete="new-password">' +
      '<button type="button" class="pf-b" data-b="seguir">Cambiar contraseña</button></div>' +
      '<div data-p="2" style="display:none"><p>Te enviamos un <b>código de 6 números</b> a ' + esc(tapar.correo(o.correo)) + '. Mira también en spam.</p>' +
      '<label>Código del correo</label><input type="tel" data-i="cod" inputmode="numeric" maxlength="6"><button type="button" class="pf-b" data-b="conf">Confirmar cambio</button></div>' +
      '<div class="pf-msg" role="status"></div><button type="button" class="pf-l" data-b="rec">¿La olvidaste? Enviar enlace a mi correo</button></div>';
    function i(n) { return caja.querySelector('[data-i="' + n + '"]'); }
    var msg = caja.querySelector('.pf-msg');
    function decir(t, bien) { msg.className = 'pf-msg' + (bien ? ' bien' : ''); msg.textContent = t; }
    function paso(n) { caja.querySelectorAll('[data-p]').forEach(function (d) { d.style.display = d.dataset.p === String(n) ? 'block' : 'none'; }); }
    function sinRed() { caja.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); decir('No se pudo. Revisa tu internet.'); }
    caja.querySelector('[data-b="seguir"]').onclick = function () {
      var b = this, act = i('act').value, cel = i('cel').value.replace(/\D/g, ''), n = i('n1').value;
      if (!act) return decir('Escribe tu contraseña actual.');
      if (n.length < 6) return decir('La contraseña nueva debe tener mínimo 6 caracteres.');
      if (n !== i('n2').value) return decir('Las dos contraseñas nuevas no son iguales.');
      if (n === act) return decir('La contraseña nueva debe ser distinta de la actual.');
      if (cel.length !== 4 || cel !== String(o.celular || '').replace(/\D/g, '').slice(-4)) return decir('Los últimos 4 dígitos no coinciden con el celular de tu cuenta.');
      b.disabled = true; decir('Revisando…', true);
      sb.auth.signInWithPassword({ email: o.correo, password: act }).then(function (r) {
        if (r.error) { b.disabled = false; return decir(esperar(r.error) ? 'Demasiados intentos. Espera unos minutos.' : 'La contraseña actual no es correcta.'); }
        return sb.auth.reauthenticate().then(function (c) {
          b.disabled = false;
          if (c.error) return decir(esperar(c.error) ? 'Espera un momento antes de pedir otro código.' : 'No se pudo enviar el código.');
          paso(2); decir('');
        });
      }).catch(sinRed);
    };
    caja.querySelector('[data-b="conf"]').onclick = function () {
      var b = this, cod = i('cod').value.replace(/\D/g, '');
      if (cod.length !== 6) return decir('El código tiene 6 números.');
      b.disabled = true; decir('Guardando…', true);
      sb.auth.updateUser({ password: i('n1').value, nonce: cod }).then(function (r) {
        b.disabled = false;
        if (r.error) return decir('El código no es correcto o ya venció. Vuelve a intentarlo.');
        ['act', 'cel', 'n1', 'n2', 'cod'].forEach(function (n) { i(n).value = ''; });
        paso(1); decir('✓ ¡Listo! Tu contraseña quedó cambiada.', true);
      }, sinRed);
    };
    caja.querySelector('[data-b="rec"]').onclick = function () {
      var b = this; b.disabled = true; decir('Enviando…', true);
      sb.auth.resetPasswordForEmail(o.correo, { redirectTo: location.origin + location.pathname }).then(function (r) {
        b.disabled = false;
        if (r.error) return decir(esperar(r.error) ? 'Ya te mandamos un correo hace poco. Espera un rato.' : errMsg(r.error));
        decir('✓ Abre el enlace que te llegó al correo (mira también en spam).', true);
      }, sinRed);
    };
  };

  // "¿Olvidaste tu contraseña?" en la pantalla de entrar, y crear la nueva al volver del correo.
  // (cliente-prueba tiene la suya; la usa el conductor)
  window.claveRecuperacion = function (auth) {
    function nueva() {
      if (document.getElementById('pf-nueva')) return;
      var d = document.createElement('div'); d.id = 'pf-nueva';
      d.style.cssText = 'position:fixed;inset:0;z-index:3000;background:rgba(17,24,39,.6);display:flex;align-items:center;justify-content:center;padding:16px';
      d.innerHTML = '<div class="pf-f" style="background:#fff;border-radius:16px;padding:18px;width:100%;max-width:380px"><h2 style="margin:0">Crea tu contraseña nueva</h2>' +
        '<label>Contraseña nueva</label><input type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres"><label>Repítela</label><input type="password" autocomplete="new-password">' +
        '<button type="button" class="pf-b">Guardar contraseña</button><div class="pf-msg"></div></div>';
      document.body.appendChild(d);
      var b = d.querySelector('button'), m = d.querySelector('.pf-msg'), f = d.querySelectorAll('input');
      b.onclick = function () {
        if (f[0].value.length < 6) { m.textContent = 'La contraseña debe tener mínimo 6 caracteres.'; return; }
        if (f[0].value !== f[1].value) { m.textContent = 'Las dos contraseñas no son iguales.'; return; }
        b.disabled = true; m.textContent = 'Guardando…';
        sb.auth.updateUser({ password: f[0].value }).then(function (r) {
          if (r.error) { b.disabled = false; m.textContent = /different from the old|same/i.test(r.error.message || '') ? 'Esa ya es tu contraseña. Escribe una distinta.' : errMsg(r.error); return; }
          m.className = 'pf-msg bien'; m.textContent = '¡Listo! Ya puedes entrar con tu contraseña nueva.';
          history.replaceState(null, '', location.pathname + location.search);
          setTimeout(function () { d.remove(); }, 2200);
        }, function () { b.disabled = false; m.textContent = 'No se pudo guardar. Revisa tu internet.'; });
      };
    }
    if (/type=recovery/.test(location.hash)) nueva();
    if (sb.auth.onAuthStateChange) sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') nueva(); });
    new MutationObserver(function () {
      var au = auth.querySelector('.au'), sw = au && au.querySelector('#au-sw');
      if (!sw || au.querySelector('#au-olv') || sw.textContent.indexOf('No tengo') < 0) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'au-l'; b.id = 'au-olv'; b.textContent = '¿Olvidaste tu contraseña?';
      au.appendChild(b);
      b.onclick = function () {
        var c = (au.querySelector('#au-c') || {}).value || '';
        au.innerHTML = '<div class="pf-f"><h1>Recuperar contraseña</h1><p>Escribe el correo de tu cuenta. Te mandamos un enlace para crear una contraseña nueva.</p>' +
          '<label>Correo</label><input type="email" value="' + esc(c).replace(/"/g, '&quot;') + '"><button type="button" class="pf-b">Enviar enlace</button><div class="pf-msg"></div>' +
          '<button type="button" class="pf-l">Volver a entrar</button></div>';
        var inp = au.querySelector('input'), go = au.querySelector('.pf-b'), m = au.querySelector('.pf-msg');
        au.querySelector('.pf-l').onclick = function () { location.reload(); };
        go.onclick = function () {
          var v = inp.value.trim();
          if (!/^\S+@\S+\.\S+$/.test(v)) { m.textContent = 'Escribe un correo válido.'; return; }
          go.disabled = true; m.textContent = 'Enviando…';
          sb.auth.resetPasswordForEmail(v, { redirectTo: location.origin + location.pathname }).then(function (r) {
            go.disabled = false;
            if (r.error) { m.textContent = esperar(r.error) ? 'Ya te mandamos un correo hace poco. Espera un rato.' : errMsg(r.error); return; }
            m.className = 'pf-msg bien'; m.textContent = 'Listo. Si ese correo tiene cuenta, te llega un enlace. Ábrelo en este celular.';
          }, function () { go.disabled = false; m.textContent = 'No se pudo enviar. Revisa tu internet.'; });
        };
      };
    }).observe(auth, { childList: true, subtree: true });
  };
})();
