import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { api, RecyclingStatus } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { Button, Card, Confetti, CountUp, ErrorText, FOTOS, Input, ProgressBar, Screen } from '../../components/ui';

interface ScanResult {
  message: string;
  pointsEarned: number;
  totalPoints: number;
  greenPoint: string;
  todayCount: number;
  dailyLimit: number;
}

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
  });

export default function Scan() {
  const { setPoints } = useAuth();
  const { colors, s } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState<RecyclingStatus | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const busy = useRef(false);

  const loadStatus = useCallback(async () => {
    try {
      const st = await api<RecyclingStatus>('/recycling/status');
      setStatus(st);
      setCooldown(st.cooldownLeft);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  // La cámara solo se enciende mientras esta pestaña está visible
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      loadStatus();
      return () => {
        setFocused(false);
        setScanning(false);
      };
    }, [loadStatus]),
  );

  // Cuenta regresiva de la espera entre botellas
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async (token: string) => {
    if (busy.current) return;
    busy.current = true;
    setScanning(false);
    setError(null);
    setResult(null);
    try {
      const r = await api<ScanResult>('/recycling/scan', { body: { token } });
      setResult(r);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPoints(r.totalPoints);
      setManual('');
    } catch (e: any) {
      setError(e.message);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      busy.current = false;
      loadStatus();
    }
  };

  const startCamera = async () => {
    setResult(null);
    setError(null);
    if (!permission?.granted) {
      const p = await requestPermission();
      if (!p.granted) {
        setError('Necesitamos permiso de cámara para leer el QR del punto verde.');
        return;
      }
    }
    setScanning(true);
  };

  const blocked = status?.blocked ?? false;
  const waiting = cooldown > 0;

  return (
    <Screen onRefresh={loadStatus} maxWidth={560} title="Reciclar" subtitle="Escanea el QR del punto verde">
      {status ? (
        <Card style={{ backgroundColor: colors.yellow, borderColor: colors.yellow }}>
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
            <Text style={[s.h2, { color: colors.yellowInk }]}>{blocked ? 'Escáner en pausa' : 'Botellas de hoy'}</Text>
            <Text style={[s.bold, { color: colors.yellowInk }]}>
              {status.todayCount} / {status.dailyLimit}
            </Text>
          </View>
          <ProgressBar value={status.todayCount} max={status.dailyLimit} color={colors.yellowBar} />
          {blocked ? (
            <Text style={{ color: colors.yellowInk, marginTop: 10, lineHeight: 21 }}>
              ¡Gran trabajo! Ya registraste las {status.dailyLimit} botellas permitidas hoy. Tu escáner se activará mañana a las{' '}
              {hhmm(status.unlocksAt)} para que sigas aumentando tu puntaje.
            </Text>
          ) : null}
        </Card>
      ) : null}

      {!blocked ? (
        <Card style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
          <Image source={FOTOS.botella} style={{ width: '100%', height: 150 }} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={{ padding: 18 }}>
            <Text style={s.h2}>¿Cómo registrar tu botella?</Text>
            <Text style={[s.muted, { marginTop: 6, lineHeight: 22 }]}>
              1. Lleva tu botella plástica (agua, cola o jugo) a un punto verde de la ESPE.{'\n'}
              2. Deposítala en el contenedor.{'\n'}
              3. Escanea el QR que aparece en la pantalla del punto verde.{'\n'}
              4. ¡Recibe tus puntos al instante! El código cambia solo y sirve una vez.
            </Text>
          </View>
        </Card>
      ) : null}

      {scanning && focused ? (
        <View
          style={{
            marginTop: 16,
            borderRadius: 20,
            overflow: 'hidden',
            aspectRatio: 1,
          }}
        >
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => submit(data)}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: '15%',
              left: '15%',
              right: '15%',
              bottom: '15%',
              borderWidth: 3,
              borderColor: '#fff',
              borderRadius: 16,
            }}
          />
        </View>
      ) : null}

      {!blocked ? (
        <View style={{ marginTop: 16 }}>
          {scanning ? (
            <Button variant="outline" icon="close" title="Cancelar" onPress={() => setScanning(false)} />
          ) : (
            <Button
              icon={waiting ? 'time' : 'scan'}
              title={waiting ? `Espera ${cooldown} s para la siguiente botella` : 'Escanear QR del punto verde'}
              disabled={waiting}
              onPress={startCamera}
            />
          )}
        </View>
      ) : null}

      {result && (
        <Card
          style={{
            marginTop: 16,
            backgroundColor: colors.soft,
            borderColor: colors.soft,
            overflow: 'hidden',
          }}
        >
          <Confetti />
          <View style={[s.row, { justifyContent: 'center', alignItems: 'flex-end', gap: 4 }]}>
            <Text style={{ fontSize: 44, fontWeight: '700', color: colors.green }}>+</Text>
            <CountUp value={result.pointsEarned} style={{ fontSize: 44, fontWeight: '700', color: colors.green }} />
            <Text
              style={{
                fontSize: 18,
                fontWeight: '600',
                color: colors.green,
                marginBottom: 9,
              }}
            >
              pts
            </Text>
          </View>
          <Text style={[s.h2, { textAlign: 'center', color: colors.green }]}>{result.message}</Text>
          <Text style={[s.muted, { textAlign: 'center', marginTop: 4 }]}>
            {result.greenPoint} · Ahora tienes {result.totalPoints} puntos · Hoy {result.todayCount}/{result.dailyLimit}
          </Text>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>

      {/* Para la versión web o si la cámara falla: pegar el código del QR */}
      {!blocked ? (
        <Card style={{ marginTop: 16 }}>
          <Text style={[s.h2, { marginBottom: 8 }]}>¿Sin cámara?</Text>
          <Input value={manual} onChangeText={setManual} placeholder="Pega aquí el código del QR" autoCapitalize="none" />
          <Button variant="outline" title="Registrar código" disabled={!manual.trim() || waiting} onPress={() => submit(manual.trim())} />
          {Platform.OS === 'web' ? (
            <Text style={[s.muted, { marginTop: 8, fontSize: 12 }]}>
              En la web, abre la pantalla del punto verde con ?demo=1 para copiar el código.
            </Text>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
