// Ya te llega · Sonido "Marimba doble" (escogido por el dueno el 30-nov-2026).
// Reemplaza los sonidos suaves de ytl.js. Se carga DESPUES de ytl.js.
// Respeta el modo silencio de la app (estaMudo) y nunca sube el volumen
// del celular: solo hace que el tono suene con mas cuerpo.
(function () {
  var ctx = null, salida = null;

  window.prepararSonido = function () {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        // Compresor: deja el sonido fuerte sin que se rompa
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 8;
        comp.attack.value = 0.002; comp.release.value = 0.12;
        salida = ctx.createGain(); salida.gain.value = 1;
        salida.connect(comp); comp.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  };

  function nota(hz, desde, dura, vol, tipo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo || 'sine';
    o.frequency.setValueAtTime(hz, desde);
    g.gain.setValueAtTime(0.0001, desde);
    g.gain.exponentialRampToValueAtTime(vol, desde + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, desde + dura);
    o.connect(g); g.connect(salida);
    o.start(desde); o.stop(desde + dura + 0.03);
  }
  // Golpe de marimba: tono de madera con su armonico
  function marimba(hz, desde, vol) {
    nota(hz, desde, 0.45, vol, 'sine');
    nota(hz * 4, desde, 0.08, vol * 0.4, 'sine');
    nota(hz * 2, desde, 0.2, vol * 0.25, 'triangle');
  }
  function mudo() { return window.estaMudo ? window.estaMudo() : false; }

  // Pedido nuevo (conductor): cuatro notas que suben, dos veces
  window.sonarAlerta = function () {
    if (mudo()) return;
    if (navigator.vibrate) { try { navigator.vibrate([140, 80, 140]); } catch (e) {} }
    if (!ctx) return;
    var t = ctx.currentTime + 0.02;
    for (var r = 0; r < 2; r++) {
      [523, 659, 784, 1047].forEach(function (hz, k) {
        marimba(hz, t + r * 0.75 + k * 0.12, 1);
        marimba(hz * 2, t + r * 0.75 + k * 0.12, 0.35);
      });
    }
  };

  // Aviso (algo paso con el pedido): dos notas, dos veces
  window.sonarAviso = function () {
    if (mudo()) return;
    if (navigator.vibrate) { try { navigator.vibrate(90); } catch (e) {} }
    if (!ctx) return;
    var t = ctx.currentTime + 0.02;
    for (var r = 0; r < 2; r++) { marimba(784, t + r * 0.32, 1); marimba(1047, t + r * 0.32 + 0.13, 1); }
  };
})();
