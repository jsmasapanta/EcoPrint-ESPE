const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Página que se deja abierta en la tablet del punto verde. Añade ?demo=1 para ver el texto del QR. */
export function kioskHtml(name: string, location: string, key: string) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Punto verde · EcoPrint ESPE</title>
<style>
  :root { --green:#1f8a4c; --teal:#14b8a6; --ink:#0f2e22; }
  * { box-sizing:border-box; }
  body { margin:0; min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center;
         font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; color:var(--ink);
         background:linear-gradient(160deg,#e8f7ee,#e0f7f5); padding:16px; text-align:center; }
  h1 { margin:0 0 4px; font-size:clamp(22px,4vw,34px); color:var(--green); }
  .loc { margin:0 0 20px; opacity:.75; }
  .card { background:#fff; border-radius:24px; padding:20px; box-shadow:0 10px 30px rgba(15,46,34,.12); }
  img { width:min(80vw,420px); height:auto; display:block; }
  .steps { margin-top:20px; font-size:18px; line-height:1.6; }
  .bar { height:6px; background:#d6efe3; border-radius:3px; margin-top:14px; overflow:hidden; }
  .bar > div { height:100%; background:linear-gradient(90deg,var(--green),var(--teal)); transition:width 1s linear; }
  .status { margin-top:10px; font-size:14px; opacity:.7; }
  #demo { margin-top:14px; max-width:min(90vw,520px); word-break:break-all; font:12px monospace; display:none; }
  button { margin-top:6px; border:0; background:var(--green); color:#fff; padding:8px 14px; border-radius:8px; cursor:pointer; }
</style>
</head>
<body>
  <h1>♻️ ${esc(name)}</h1>
  <p class="loc">${esc(location)}</p>
  <div class="card">
    <img id="qr" alt="Código QR para registrar tu botella">
    <div class="bar"><div id="bar" style="width:100%"></div></div>
    <div class="status" id="status">Cargando…</div>
  </div>
  <div class="steps">1. Deposita tu botella &nbsp;·&nbsp; 2. Escanea con la app EcoPrint &nbsp;·&nbsp; 3. ¡Gana puntos!</div>
  <div id="demo"><div id="token"></div><button onclick="navigator.clipboard.writeText(cur.token)">Copiar código</button></div>
<script>
  const KEY = ${JSON.stringify(key)};
  const demo = new URLSearchParams(location.search).has('demo');
  let cur = null;
  async function tick() {
    try {
      const q = cur ? '?prev=' + encodeURIComponent(cur.nonce) + '&exp=' + cur.exp : '';
      const r = await fetch('/kiosk/' + KEY + '/qr' + q);
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      if (!d.unchanged) {
        cur = d;
        document.getElementById('qr').src = d.image;
        document.getElementById('token').textContent = d.token;
        document.getElementById('demo').style.display = demo ? 'block' : 'none';
      }
      const left = Math.max(0, cur.exp - 15 - Date.now() / 1000);
      document.getElementById('bar').style.width = Math.min(100, left / cur.refreshSeconds * 100) + '%';
      document.getElementById('status').textContent = 'El código cambia automáticamente · un uso por código';
    } catch (e) {
      document.getElementById('status').textContent = 'Sin conexión, reintentando…';
    }
  }
  tick();
  setInterval(tick, 2000);
</script>
</body>
</html>`;
}
