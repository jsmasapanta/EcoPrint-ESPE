import { useEffect, useRef } from 'react';
import { WebView } from 'react-native-webview';

export interface MapFrameProps {
  uri: string;
  /** Se llama cuando tocan un marcador del mapa */
  onPoint?: (id: string) => void;
  /** Metros desde el usuario a cada punto, al usar "¿Cuál me queda cerca?" */
  onDistances?: (d: Record<string, number>) => void;
  /** Cambia este objeto para centrar el mapa en un punto */
  focus?: { id: string } | null;
}

/** Celular: el mapa Leaflet que sirve el backend, dentro de un WebView */
export function MapFrame({ uri, onPoint, onDistances, focus }: MapFrameProps) {
  const ref = useRef<any>(null); // tipos de WebView no aceptan RefObject con null
  useEffect(() => {
    if (focus) ref.current?.injectJavaScript(`window.ecoprintFocus && window.ecoprintFocus(${JSON.stringify(focus.id)}); true;`);
  }, [focus]);
  return (
    <WebView
      ref={ref}
      style={{ flex: 1 }}
      source={{ uri }}
      geolocationEnabled
      onMessage={(e) => {
        try {
          const d = JSON.parse(e.nativeEvent.data);
          if (d.type === 'ecoprint:point') onPoint?.(d.id);
          if (d.type === 'ecoprint:distances') onDistances?.(d.d);
        } catch {}
      }}
    />
  );
}
