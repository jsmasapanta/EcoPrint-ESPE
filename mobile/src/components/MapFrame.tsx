import { WebView } from 'react-native-webview';

/** Celular: el mapa Leaflet que sirve el backend, dentro de un WebView */
export function MapFrame({ uri }: { uri: string }) {
  return <WebView style={{ flex: 1 }} source={{ uri }} geolocationEnabled />;
}
