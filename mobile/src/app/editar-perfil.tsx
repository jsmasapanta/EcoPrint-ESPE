import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { api, Options, User } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { Button, Card, ChipSelect, confirm, ErrorText, Input, notify, Screen, SectionTitle } from '../components/ui';

export default function EditProfile() {
  const { user, setUser, logout } = useAuth();
  const { s } = useTheme();
  const [opts, setOpts] = useState<Options | null>(null);
  const [f, setF] = useState({
    phone: user?.phone ?? '',
    altEmail: user?.altEmail ?? '',
    career: user?.career ?? '',
    level: user?.level ?? 0,
  });
  const [pw, setPw] = useState({ current: '', password: '', password2: '' });
  const [delPw, setDelPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<Options>('/auth/options').then(setOpts).catch(() => {});
  }, []);

  const save = async () => {
    setError(null);
    setBusy('save');
    try {
      setUser(
        await api<User>('/auth/me', {
          method: 'PATCH',
          body: { ...f, altEmail: f.altEmail.trim() || undefined, level: f.level || undefined, career: f.career || undefined },
        }),
      );
      router.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const changePassword = async () => {
    setError(null);
    if (pw.password !== pw.password2) return setError('Las contraseñas nuevas no coinciden');
    setBusy('pw');
    try {
      await api('/auth/me/password', { body: { current: pw.current, password: pw.password } });
      setPw({ current: '', password: '', password2: '' });
      notify('Listo', 'Tu contraseña se cambió correctamente.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    setError(null);
    if (!(await confirm('¿Eliminar tu cuenta?', 'Se borrarán tus datos personales y perderás tus puntos. No se puede deshacer.'))) return;
    setBusy('del');
    try {
      await api('/auth/me', { method: 'DELETE', body: { password: delPw } });
      await logout();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen maxWidth={560}>
      <Card>
        <Text style={[s.muted, { marginBottom: 12 }]}>
          Tu nombre, cédula y correo institucional no se pueden cambiar. Si hay un error, escribe al administrador.
        </Text>
        <Input label="Celular" value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} keyboardType="phone-pad" maxLength={10} />
        <Input
          label="Correo alternativo"
          value={f.altEmail}
          onChangeText={(v) => setF({ ...f, altEmail: v })}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <ChipSelect label="Carrera" options={opts?.careers ?? []} value={f.career} onChange={(v) => setF({ ...f, career: v })} />
        <ChipSelect
          label="Nivel"
          options={opts?.levels ?? []}
          value={f.level}
          onChange={(v) => setF({ ...f, level: v })}
          format={(n) => `${n}.º`}
        />
        <ErrorText>{error}</ErrorText>
        <Button title="Guardar cambios" onPress={save} loading={busy === 'save'} />
      </Card>

      <SectionTitle>Cambiar contraseña</SectionTitle>
      <Card>
        <Input label="Contraseña actual" value={pw.current} onChangeText={(v) => setPw({ ...pw, current: v })} secureTextEntry />
        <Input
          label="Nueva contraseña"
          value={pw.password}
          onChangeText={(v) => setPw({ ...pw, password: v })}
          secureTextEntry
          hint="8+ caracteres con mayúscula, minúscula y número"
        />
        <Input label="Repite la nueva" value={pw.password2} onChangeText={(v) => setPw({ ...pw, password2: v })} secureTextEntry />
        <Button title="Cambiar contraseña" variant="outline" onPress={changePassword} loading={busy === 'pw'} />
      </Card>

      {user?.role !== 'ADMIN' ? (
        <>
          <SectionTitle>Eliminar mi cuenta</SectionTitle>
          <Card>
            <Text style={[s.muted, { marginBottom: 10 }]}>
              Derecho de eliminación (LOPDP): borramos tu cédula, celular, correos y foto. Tus botellas quedan en las
              estadísticas sin tu nombre.
            </Text>
            <Input label="Confirma con tu contraseña" value={delPw} onChangeText={setDelPw} secureTextEntry />
            <Button title="Eliminar mi cuenta" variant="danger" disabled={!delPw} onPress={deleteAccount} loading={busy === 'del'} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
