import { loginSchema } from '@lms/shared';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { apiErrors, validate, type FieldErrors } from '@/lib/errors';
import { AuthScreen } from '@/ui/AuthScreen';
import { Alert, Button, Field, styles } from '@/ui/components';
import { colors, space } from '@/ui/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setFormError('');
    const { data, errors } = validate(loginSchema, { email, password });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      await signIn({ email: data.email, password: data.password }); // the gate then opens the app
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Sign in" subtitle="Welcome back. Sign in to continue learning.">
      <Alert>{formError}</Alert>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button title="Sign in" onPress={submit} loading={loading} style={{ marginTop: space(2) }} />
      <Text style={[styles.sub, { textAlign: 'center', marginTop: space(6) }]}>
        New here?{' '}
        <Link href="/register" replace style={{ color: colors.brand, fontWeight: '600' }}>
          Create an account
        </Link>
      </Text>
      <Text style={[styles.sub, { textAlign: 'center', marginTop: space(3), fontSize: 13 }]}>
        Forgot your password? Ask your institute’s admin to reset it.
      </Text>
    </AuthScreen>
  );
}
