/** Web: react-native-webview no funciona en navegador, se usa un iframe */
export function MapFrame({ uri }: { uri: string }) {
  return (
    <iframe
      src={uri}
      title="Mapa de puntos verdes"
      allow="geolocation"
      style={{ border: 0, width: '100%', height: '100%', flex: 1 }}
    />
  );
}
