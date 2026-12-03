import { registerSchema } from '@lms/shared';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { apiErrors, validate, type FieldErrors } from '@/lib/errors';
import { AuthScreen } from '@/ui/AuthScreen';
import { Alert, Button, Field, styles } from '@/ui/components';
import { colors, space } from '@/ui/theme';

/** Student sign-up. Teachers sign up on the website. */
export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setFormError('');
    const { data, errors } = validate(registerSchema, { name, email, password, role: 'STUDENT' });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      await signUp(data);
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Create your account" subtitle="Join courses and learn from your phone.">
      <Alert>{formError}</Alert>
      <Field label="Full name" value={name} onChangeText={setName} error={errors.name} autoComplete="name" textContentType="name" />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        hint="At least 8 characters, with a letter and a number."
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      <Button title="Create account" onPress={submit} loading={loading} style={{ marginTop: space(2) }} />
      <Text style={[styles.sub, { textAlign: 'center', marginTop: space(6) }]}>
        Already have an account?{' '}
        <Link href="/login" replace style={{ color: colors.brand, fontWeight: '600' }}>
          Sign in
        </Link>
      </Text>
    </AuthScreen>
  );
}
