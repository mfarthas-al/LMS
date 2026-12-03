import { formatLkr, type PaymentStatus } from '@lms/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/errors';
import { Alert, Badge, Button, Card, Empty, Loading, Screen, styles } from '@/ui/components';
import { space } from '@/ui/theme';

const STATUS: Partial<Record<PaymentStatus, { label: string; tone: 'amber' | 'green' | 'red' }>> = {
  PENDING_REVIEW: { label: 'In review', tone: 'amber' },
  SUCCESS: { label: 'Approved', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
};

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-LK', { dateStyle: 'medium' }) : '—');

export default function PaymentsScreen() {
  const { submitted } = useLocalSearchParams<{ submitted?: string }>();
  const router = useRouter();
  const payments = useQuery({ queryKey: ['my-payments'], queryFn: enrollApi.myPayments });

  return (
    <Screen refreshing={payments.isRefetching} onRefresh={() => void payments.refetch()}>
      {submitted ? <Alert kind="success">Slip submitted. You’ll get access as soon as an admin approves it.</Alert> : null}
      <Alert>{payments.error ? apiErrors(payments.error).message : null}</Alert>
      {payments.isLoading && <Loading />}
      {payments.data?.length === 0 && <Empty icon="receipt-outline" title="No payments yet" text="Bank slips you submit appear here." />}
      {payments.data?.map((p) => {
        const s = STATUS[p.status] ?? { label: p.status.toLowerCase(), tone: 'amber' as const };
        return (
          <Card key={p.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space(3) }}>
              <Text style={[styles.h3, { flex: 1 }]} numberOfLines={2}>
                {p.course.title}
              </Text>
              <Badge tone={s.tone}>{s.label}</Badge>
            </View>
            <Text style={styles.sub}>
              {formatLkr(p.slipAmountCents ?? p.amountCents)} · paid {date(p.paidAt)} · ref {p.slipReference ?? '—'}
            </Text>
            <Text style={[styles.sub, { fontSize: 12 }]}>Submitted {date(p.createdAt)}</Text>
            {p.status === 'REJECTED' && (
              <View style={{ marginTop: space(3) }}>
                <Alert>Rejected{p.rejectReason ? `: ${p.rejectReason}` : ''}.</Alert>
                <Button title="Upload a new slip" variant="secondary" onPress={() => router.push(`/checkout/${p.course.id}`)} />
              </View>
            )}
            {p.status === 'SUCCESS' && (
              <Button title="Open course" variant="ghost" onPress={() => router.push(`/course/${p.course.id}`)} style={{ marginTop: space(1) }} />
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
