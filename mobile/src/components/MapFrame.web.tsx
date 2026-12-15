import { useEffect, useRef } from 'react';
import type { MapFrameProps } from './MapFrame';

/** Web: react-native-webview no funciona en navegador, se usa un iframe */
export function MapFrame({ uri, onPoint, onDistances, focus }: MapFrameProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return; // solo mensajes de nuestro mapa
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (d?.type === 'ecoprint:point') onPoint?.(d.id);
        if (d?.type === 'ecoprint:distances') onDistances?.(d.d);
      } catch {}
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onPoint, onDistances]);
  useEffect(() => {
    if (focus) ref.current?.contentWindow?.postMessage(JSON.stringify({ type: 'ecoprint:focus', id: focus.id }), '*');
  }, [focus]);
  return (
    <iframe
      ref={ref}
      src={uri}
      title="Mapa de puntos verdes"
      allow="geolocation"
      style={{ border: 0, width: '100%', height: '100%', flex: 1 }}
    />
  );
}
