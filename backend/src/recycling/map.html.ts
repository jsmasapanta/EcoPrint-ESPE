interface Point {
  id: string;
  name: string;
  location: string;
  bottles?: number;
  fullSince?: Date | null;
  latitude: number | null;
  longitude: number | null;
}

// Centro del campus Sangolquí de la ESPE
const CAMPUS: [number, number] = [-0.3128, -78.4455];

/** Mapa público de los puntos verdes. Los datos van como JSON escapado para evitar inyección de HTML. */
export function mapHtml(points: Point[], dark: boolean) {
  const data = JSON.stringify(points.filter((p) => p.latitude != null && p.longitude != null)).replace(
    /</g,
    '\\u003c',
  );
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Puntos verdes · EcoPrint ESPE</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#map { height:100%; margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; }
  body { background:${dark ? '#0b1410' : '#f3faf6'}; }
  ${dark ? '.leaflet-tile-pane { filter: invert(1) hue-rotate(180deg) brightness(.9) contrast(.9); }' : ''}
  .pin { width:34px; height:34px; border-radius:50%; background:#1f8a4c; color:#fff; display:flex;
         align-items:center; justify-content:center; font-size:18px; border:3px solid #fff; box-shadow:0 2px 8px rgba(0,0,0,.35); }
  .me { width:16px; height:16px; border-radius:50%; background:#2563eb; border:3px solid #fff; box-shadow:0 0 0 6px rgba(37,99,235,.25); }
  .leaflet-popup-content b { color:#1f8a4c; }
  .pin { position:relative; }
  .pin.full { background:#d97706; }
  .pin span { position:absolute; top:-8px; right:-10px; min-width:18px; height:18px; padding:0 4px; border-radius:9px;
              background:#C6F135; color:#14532d; font:700 11px/18px system-ui,sans-serif; text-align:center; border:2px solid #fff; }
  #locate { position:absolute; z-index:1000; right:12px; bottom:24px; border:0; border-radius:24px; padding:10px 14px;
            background:#1f8a4c; color:#fff; font-weight:700; box-shadow:0 4px 12px rgba(0,0,0,.25); cursor:pointer; }
</style>
</head>
<body>
<div id="map"></div>
<button id="locate">📍 ¿Cuál me queda cerca?</button>
<script>
  const points = ${data};
  const map = L.map('map').setView(${JSON.stringify(CAMPUS)}, 17);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap'
  }).addTo(map);
  const icon = L.divIcon({ className: '', html: '<div class="pin">♻️</div>', iconSize: [34, 34], iconAnchor: [17, 17] });
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const markers = points.map((p) => {
    // Zona de calor: más botellas, círculo más grande
    if (p.bottles) L.circle([p.latitude, p.longitude], { radius: Math.min(80, 15 + p.bottles * 4), stroke: false, fillColor: '#84cc16', fillOpacity: 0.28, interactive: false }).addTo(map);
    const html = '<div class="pin' + (p.fullSince ? ' full' : '') + '">♻️' + (p.bottles ? '<span>' + p.bottles + '</span>' : '') + '</div>';
    const m = L.marker([p.latitude, p.longitude], {
      icon: L.divIcon({ className: '', html, iconSize: [34, 34], iconAnchor: [17, 17] }),
      title: p.name + (p.bottles ? ' · ' + p.bottles + ' botellas' : ''),
    }).addTo(map);
    m.base = '<b>' + esc(p.name) + '</b><br>' + esc(p.location) + (p.fullSince ? '<br>⚠️ Reportado lleno' : '');
    m.pointId = p.id;
    // Avisa a la app (WebView en celular, iframe en web) para abrir la ficha del punto
    m.on('click', () => send({ type: 'ecoprint:point', id: p.id }));
    return m.bindPopup(m.base);
  });
  function send(msg) {
    const s = JSON.stringify(msg);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else if (window.parent !== window) window.parent.postMessage(s, '*');
  }
  // La app pide centrar un punto cuando tocan su tarjeta
  function focusPoint(id) {
    const m = markers.find((x) => x.pointId === id);
    if (m) { map.setView(m.getLatLng(), 18); m.openPopup(); }
  }
  window.addEventListener('message', (e) => {
    try { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; if (d && d.type === 'ecoprint:focus') focusPoint(d.id); } catch {}
  });
  window.ecoprintFocus = focusPoint;
  const fitAll = () => { if (markers.length && map.getSize().y > 0) map.fitBounds(L.featureGroup(markers).getBounds().pad(0.4), { maxZoom: 18 }); };
  fitAll();
  // El iframe puede medir 0 al cargar: reajustar cuando tome su tamaño, salvo que el usuario ya movió el mapa
  let moved = false;
  map.on('dragstart', () => { moved = true; });
  new ResizeObserver(() => { map.invalidateSize(); if (!moved) fitAll(); }).observe(document.getElementById('map'));

  document.getElementById('locate').onclick = () => {
    if (!navigator.geolocation) return alert('Tu navegador no permite ubicación');
    navigator.geolocation.getCurrentPosition((pos) => {
      const me = L.latLng(pos.coords.latitude, pos.coords.longitude);
      L.marker(me, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [16, 16] }) }).addTo(map);
      let best = null;
      for (const m of markers) { const d = me.distanceTo(m.getLatLng()); if (!best || d < best.d) best = { m, d }; }
      // La app ordena sus tarjetas por distancia
      send({ type: 'ecoprint:distances', d: Object.fromEntries(markers.map((m) => [m.pointId, Math.round(me.distanceTo(m.getLatLng()))])) });
      // shortcut: línea recta hasta el punto; para ruta por caminos usar OSRM a pie
      if (window.ruta) map.removeLayer(window.ruta);
      if (best) window.ruta = L.polyline([me, best.m.getLatLng()], { color: '#2563eb', weight: 4, dashArray: '8 8' }).addTo(map);
      if (best) { map.fitBounds(L.latLngBounds([me, best.m.getLatLng()]).pad(0.3), { maxZoom: 18 }); best.m.openPopup();
        best.m.setPopupContent(best.m.base + '<br>📏 a ' + Math.round(best.d) + ' m de ti'); }
    }, () => alert('No pudimos obtener tu ubicación'));
  };
</script>
</body>
</html>`;
}
