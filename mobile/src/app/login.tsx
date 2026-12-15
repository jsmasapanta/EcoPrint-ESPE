import { useEffect, useState } from 'react';
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Redirect } from 'expo-router';
import { api, ApiError, Impact, Options } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { Button, Card, ChipSelect, ErrorText, FOTOS, Input } from '../components/ui';

type Mode = 'login' | 'register' | 'verify';

export default function Login() {
  const { user, login, register, verify } = useAuth();
  const { colors, s } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width > 900;

  const [mode, setMode] = useState<Mode>('login');
  const [opts, setOpts] = useState<Options | null>(null);
  const [impact, setImpact] = useState<Impact | null>(null);
  const [f, setF] = useState({
    name: '',
    email: '',
    cedula: '',
    phone: '',
    altEmail: '',
    career: '',
    level: 0,
    password: '',
    password2: '',
    acceptTerms: false,
  });
  const [code, setCode] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  const set = (k: keyof typeof f) => (v: any) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    api<Options>('/auth/options')
      .then(setOpts)
      .catch(() => {});
    api<Impact>('/stats/impact')
      .then(setImpact)
      .catch(() => {});
  }, []);

  if (user) return <Redirect href="/" />;

  const go = (m: Mode) => {
    setError(null);
    setInfo(null);
    setMode(m);
  };

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        try {
          await login(f.email, f.password);
        } catch (e) {
          if (e instanceof ApiError && e.data?.needsVerification) {
            await api('/auth/resend', { body: { email: f.email } }).catch(() => {});
            go('verify');
            setInfo('Tu correo aún no está verificado. Te enviamos un código nuevo.');
            return;
          }
          throw e;
        }
      } else if (mode === 'register') {
        if (f.password !== f.password2) throw new Error('Las contraseñas no coinciden');
        if (!f.career || !f.level) throw new Error('Elige tu carrera y tu nivel');
        const r = await register({
          name: f.name,
          email: f.email.trim(),
          cedula: f.cedula.trim(),
          phone: f.phone.trim(),
          altEmail: f.altEmail.trim() || undefined,
          career: f.career,
          level: f.level,
          password: f.password,
          acceptTerms: f.acceptTerms,
        });
        go('verify');
        setInfo(r.message);
      } else {
        await verify(f.email, code.trim());
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      const r = await api<{ message: string }>('/auth/resend', {
        body: { email: f.email },
      });
      setInfo(r.message);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const domain = opts?.emailDomain ?? 'espe.edu.ec';

  // Carrusel de bienvenida con tarjetas translúcidas sobre la foto
  const slideW = Math.min(width - 40, 460);
  const slides = [
    {
      img: FOTOS.botella,
      title: '¿Qué es EcoPrint?',
      text: 'Recicla tus botellas plásticas en los puntos verdes del campus.',
    },
    {
      img: FOTOS.impresora3d,
      title: 'Gana premios en 3D',
      text: 'Cambia tus puntos por figuras impresas con plástico reciclado.',
    },
    {
      img: FOTOS.planta,
      title: 'Impacto real',
      text: impact
        ? `${impact.bottles} botellas · ${impact.kgCo2} kg de CO₂ evitado · ${impact.students ?? 0} estudiantes`
        : 'Cada botella cuenta para el planeta.',
    },
  ];

  const hero = (
    <View
      style={{
        flex: wide ? 1 : undefined,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: wide ? 0 : 40,
      }}
    >
      <Image
        source={require('../../assets/splash-icon.png')}
        style={{ width: 68, height: 68, marginBottom: 14 }}
        accessibilityLabel="Logo de EcoPrint"
      />
      <Text
        style={{
          color: '#fff',
          fontSize: wide ? 46 : 34,
          fontWeight: '300',
          letterSpacing: wide ? 14 : 10,
        }}
      >
        ECOPRINT
      </Text>
      <Text
        style={{
          color: '#ffffffd9',
          fontSize: 13,
          letterSpacing: 6,
          marginTop: 4,
        }}
      >
        ESPE
      </Text>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '500', marginTop: 14, letterSpacing: 0.5 }}>Recicla, suma, canjea.</Text>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width: slideW, marginTop: 28, flexGrow: 0 }}
        onScroll={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / slideW))}
        scrollEventThrottle={32}
      >
        {slides.map((sl) => (
          <View key={sl.title} style={{ width: slideW }}>
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: 'rgba(255,255,255,0.16)',
                borderColor: 'rgba(255,255,255,0.28)',
                borderWidth: 1,
                borderRadius: 16,
                overflow: 'hidden',
              }}
            >
              <Image source={sl.img} style={{ width: 110, height: 92 }} accessibilityIgnoresInvertColors />
              <View style={{ flex: 1, padding: 12, justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{sl.title}</Text>
                <Text
                  style={{
                    color: '#ffffffe0',
                    fontSize: 13,
                    marginTop: 3,
                    lineHeight: 18,
                  }}
                >
                  {sl.text}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
        {slides.map((sl, i) => (
          <View
            key={sl.title}
            style={{
              width: i === slide ? 22 : 14,
              height: 3,
              borderRadius: 2,
              backgroundColor: i === slide ? '#fff' : '#ffffff66',
            }}
          />
        ))}
      </View>
    </View>
  );

  return (
    <ImageBackground source={FOTOS.cordillera} resizeMode="cover" style={{ flex: 1, backgroundColor: '#2d4a3a' }}>
      <View style={{ flex: 1, backgroundColor: 'rgba(6,24,16,0.30)' }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: wide ? 'center' : 'space-between',
              padding: 20,
              flexDirection: wide ? 'row' : 'column',
              maxWidth: 1100,
              width: '100%',
              alignSelf: 'center',
              gap: 28,
            }}
          >
            {hero}
            <View
              style={{
                flex: wide ? 1 : undefined,
                maxWidth: 480,
                width: '100%',
                alignSelf: 'center',
              }}
            >
              <Card style={{ borderRadius: 24, borderWidth: 0, padding: 22 }}>
                <Text style={[s.h2, { marginBottom: 12 }]}>
                  {mode === 'login' ? 'Ingresa a tu cuenta' : mode === 'register' ? 'Crea tu cuenta ESPE' : 'Verifica tu correo'}
                </Text>

                {mode !== 'verify' && (
                  <>
                    {mode === 'register' && (
                      <Input
                        label="Nombres y apellidos completos"
                        value={f.name}
                        onChangeText={set('name')}
                        placeholder="Ana María Pérez López"
                      />
                    )}
                    <Input
                      label="Correo institucional"
                      value={f.email}
                      onChangeText={set('email')}
                      placeholder={`usuario@${domain}`}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      autoComplete="email"
                    />
                  </>
                )}

                {mode === 'register' && (
                  <>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Input
                          label="Cédula"
                          value={f.cedula}
                          onChangeText={set('cedula')}
                          placeholder="1712345678"
                          keyboardType="number-pad"
                          maxLength={10}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Input
                          label="Celular"
                          value={f.phone}
                          onChangeText={set('phone')}
                          placeholder="0991234567"
                          keyboardType="phone-pad"
                          maxLength={10}
                        />
                      </View>
                    </View>
                    <Input
                      label="Correo alternativo (opcional)"
                      value={f.altEmail}
                      onChangeText={set('altEmail')}
                      placeholder="tucorreo@gmail.com"
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                    <ChipSelect label="Carrera" options={opts?.careers ?? []} value={f.career} onChange={set('career')} />
                    <ChipSelect
                      label="Nivel"
                      options={opts?.levels ?? []}
                      value={f.level}
                      onChange={set('level')}
                      format={(n) => `${n}.º`}
                    />
                  </>
                )}

                {mode !== 'verify' ? (
                  <Input
                    label="Contraseña"
                    value={f.password}
                    onChangeText={set('password')}
                    placeholder={mode === 'register' ? '8+ caracteres, mayúscula, minúscula y número' : '••••••••'}
                    secureTextEntry
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    onSubmitEditing={mode === 'login' ? submit : undefined}
                  />
                ) : null}
                {mode === 'register' && (
                  <>
                    <Input label="Repite la contraseña" value={f.password2} onChangeText={set('password2')} secureTextEntry />
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: f.acceptTerms }}
                      onPress={() => set('acceptTerms')(!f.acceptTerms)}
                      style={[s.row, { gap: 10, marginBottom: 8 }]}
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          borderWidth: 2,
                          borderColor: colors.green,
                          backgroundColor: f.acceptTerms ? colors.green : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {f.acceptTerms ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}
                      </View>
                      <Text style={[s.muted, { flex: 1, fontSize: 13 }]}>
                        Acepto que EcoPrint ESPE trate mis datos (cédula, celular y carrera) solo para gestionar mis puntos y premios, según
                        la Ley Orgánica de Protección de Datos Personales. Mis datos se guardan cifrados en servidores de Amazon Web
                        Services (EE. UU.) y no se comparten con terceros. Puedo eliminar mi cuenta cuando quiera.
                      </Text>
                    </Pressable>
                  </>
                )}

                {mode === 'verify' && (
                  <>
                    <Text style={[s.muted, { marginBottom: 12 }]}>
                      Escribe el código de 6 dígitos que llegó a <Text style={s.bold}>{f.email}</Text>. Revisa también la carpeta de spam.
                    </Text>
                    <Input
                      label="Código"
                      value={code}
                      onChangeText={setCode}
                      placeholder="123456"
                      keyboardType="number-pad"
                      maxLength={6}
                      autoComplete="one-time-code"
                      style={{
                        fontSize: 26,
                        letterSpacing: 8,
                        textAlign: 'center',
                      }}
                      onSubmitEditing={submit}
                    />
                  </>
                )}

                {info ? <Text style={{ color: colors.green, marginVertical: 6 }}>{info}</Text> : null}
                <ErrorText>{error}</ErrorText>
                <Button
                  title={mode === 'login' ? 'Ingresar' : mode === 'register' ? 'Crear cuenta' : 'Verificar y entrar'}
                  onPress={submit}
                  loading={busy}
                />
                {mode === 'verify' ? <Button variant="outline" style={{ marginTop: 10 }} title="Reenviar código" onPress={resend} /> : null}
                <Button
                  variant="outline"
                  style={{ marginTop: 10 }}
                  title={mode === 'login' ? '¿No tienes cuenta? Regístrate' : 'Ya tengo cuenta'}
                  onPress={() => go(mode === 'login' ? 'register' : 'login')}
                />
              </Card>
              <Text
                style={{
                  color: '#ffffffd9',
                  textAlign: 'center',
                  fontSize: 12,
                  marginTop: 12,
                }}
              >
                Solo para estudiantes de la Universidad de las Fuerzas Armadas ESPE · @{domain}
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </ImageBackground>
  );
}
