import { Ionicons } from '@expo/vector-icons';
import { formatLkr, slipUploadSchema } from '@lms/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { enrollApi, uploadForm } from '@/lib/api';
import { apiErrors, validate, type FieldErrors } from '@/lib/errors';
import { choosePdf, choosePhoto, PDF_LIMIT_MB, SlipError, takePhoto, type SlipFile } from '@/lib/slip-file';
import { Alert, Button, Card, Field, Loading, Row, Screen, styles } from '@/ui/components';
import { colors, radius, space } from '@/ui/theme';

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Pay by bank deposit / transfer: show the account, then upload the slip for an admin to check. */
export default function CheckoutScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const course = useQuery({ queryKey: ['course', courseId], queryFn: () => enrollApi.course(courseId) });
  const bank = useQuery({ queryKey: ['bank-details'], queryFn: enrollApi.bankDetails });

  const [slip, setSlip] = useState<SlipFile | null>(null);
  const [picking, setPicking] = useState(false);
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [paidAt, setPaidAt] = useState(today());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (course.data && !amount) setAmount(String(course.data.priceCents / 100));
  }, [course.data, amount]);

  async function pick(fn: () => Promise<SlipFile | null>) {
    setPicking(true);
    setErrors((e) => ({ ...e, slip: undefined }));
    try {
      const file = await fn();
      if (file) setSlip(file);
    } catch (err) {
      setErrors((e) => ({ ...e, slip: err instanceof SlipError ? err.message : 'Couldn’t open that file. Try a photo instead.' }));
    } finally {
      setPicking(false);
    }
  }

  async function submit() {
    setFormError('');
    const { data, errors } = validate(slipUploadSchema, { courseId, reference, amount, paidAt });
    if (!slip) errors.slip = 'Attach a photo or PDF of your slip';
    setErrors(errors);
    if (!data || !slip) return;

    setLoading(true);
    try {
      await uploadForm('/payments/manual', { courseId, reference, amount, paidAt }, {
        slip: { uri: slip.uri, name: slip.name, type: slip.type },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['course', courseId] }),
        queryClient.invalidateQueries({ queryKey: ['my-payments'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
      ]);
      router.replace('/payments?submitted=1');
    } catch (err) {
      const { message, fields } = apiErrors(err);
      setFormError(message);
      setErrors(fields);
      setLoading(false);
    }
  }

  if (course.isLoading || bank.isLoading) return <Loading />;
  if (!course.data) return <Screen><Alert>{apiErrors(course.error).message}</Alert></Screen>;

  const c = course.data;
  const blocked =
    c.viewer.status === 'enrolled'
      ? 'You’re already enrolled in this course.'
      : c.viewer.status === 'pending'
        ? 'Your slip for this course is already waiting for review.'
        : c.priceCents === 0
          ? 'This course is free — enroll from the course page.'
          : null;

  return (
    <Screen>
      <Text style={styles.sub}>{c.title}</Text>
      <Text style={[styles.title, { marginBottom: space(4) }]}>{formatLkr(c.priceCents)}</Text>

      {blocked ? (
        <Alert kind="info">{blocked}</Alert>
      ) : (
        <>
          <Card>
            <Text style={styles.h3}>1. Pay into this account</Text>
            {bank.data ? (
              <>
                <Row label="Bank" value={bank.data.bankName} />
                <Row label="Branch" value={bank.data.branch} />
                <Row label="Account name" value={bank.data.accountName} />
                <Pressable
                  onPress={async () => {
                    await Clipboard.setStringAsync(bank.data!.accountNumber);
                    setCopied(true);
                  }}
                >
                  <Row
                    label="Account number"
                    value={
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, letterSpacing: 1 }}>
                          {bank.data.accountNumber}
                        </Text>
                        <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={colors.brand} />
                      </View>
                    }
                  />
                </Pressable>
                <Row label="Amount" value={formatLkr(c.priceCents)} />
                {bank.data.instructions ? <Text style={[styles.sub, { marginTop: space(2) }]}>{bank.data.instructions}</Text> : null}
              </>
            ) : (
              <View style={{ marginTop: space(3) }}>
                <Alert kind="info">Bank details haven’t been set up yet. Please contact the institute.</Alert>
              </View>
            )}
          </Card>

          <Card>
            <Text style={styles.h3}>2. Upload your slip</Text>
            <Text style={[styles.sub, { marginBottom: space(4) }]}>An admin checks it and unlocks the course, usually within a day.</Text>
            <Alert>{formError}</Alert>

            {slip ? (
              <View style={{ marginBottom: space(4) }}>
                {slip.isImage ? (
                  <Image source={{ uri: slip.uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }} resizeMode="contain" />
                ) : (
                  <View style={[styles.row, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: space(3) }]}>
                    <Ionicons name="document-text-outline" size={22} color={colors.brand} />
                    <Text style={{ flex: 1, color: colors.text }} numberOfLines={1}>{slip.name}</Text>
                  </View>
                )}
                <Button title="Change slip" variant="ghost" onPress={() => setSlip(null)} />
              </View>
            ) : (
              <View style={{ gap: space(2), marginBottom: space(2) }}>
                <Button title="Take a photo" icon="camera-outline" variant="secondary" loading={picking} onPress={() => pick(takePhoto)} />
                <Button title="Choose from gallery" icon="image-outline" variant="secondary" disabled={picking} onPress={() => pick(choosePhoto)} />
                <Button title={`Choose a PDF (max ${PDF_LIMIT_MB} MB)`} icon="document-outline" variant="secondary" disabled={picking} onPress={() => pick(choosePdf)} />
              </View>
            )}
            {errors.slip ? <Text style={[styles.fieldError, { marginBottom: space(3) }]}>{errors.slip}</Text> : null}

            <Field label="Reference / transaction number" value={reference} onChangeText={setReference} error={errors.reference} autoCapitalize="characters" />
            <Field label="Amount paid (LKR)" value={amount} onChangeText={setAmount} error={errors.amount} keyboardType="decimal-pad" />
            <Field label="Date paid" value={paidAt} onChangeText={setPaidAt} error={errors.paidAt} hint="Format: YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
            <Button title="Submit slip" onPress={submit} loading={loading} disabled={!bank.data || picking} />
          </Card>
        </>
      )}
    </Screen>
  );
}
