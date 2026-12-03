import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { enrollApi } from '@/lib/api';
import { apiErrors } from '@/lib/errors';
import { Alert, Button, Empty, Loading, Screen, styles } from '@/ui/components';
import { CourseCard } from '@/ui/CourseCard';
import { colors, space } from '@/ui/theme';

const PAGE_SIZE = 20;

export default function CoursesScreen() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const catalog = useQuery({
    queryKey: ['catalog', query, page],
    queryFn: () => enrollApi.catalog({ search: query || undefined, page, pageSize: PAGE_SIZE }),
  });
  const pages = catalog.data ? Math.max(1, Math.ceil(catalog.data.total / catalog.data.pageSize)) : 1;

  return (
    <Screen refreshing={catalog.isRefetching} onRefresh={() => void catalog.refetch()}>
      <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: space(2), marginBottom: space(4) }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Subject, grade, title or teacher"
          placeholderTextColor={colors.faint}
          style={{ flex: 1, fontSize: 16, color: colors.text, paddingVertical: space(2.5) }}
          returnKeyType="search"
        />
        {search ? <Ionicons name="close-circle" size={18} color={colors.faint} onPress={() => setSearch('')} /> : null}
      </View>

      <Alert>{catalog.error ? apiErrors(catalog.error).message : null}</Alert>
      {catalog.isLoading && <Loading />}
      {catalog.data?.items.length === 0 && (
        <Empty
          icon="search-outline"
          title={query ? 'No courses match your search' : 'No courses yet'}
          text={query ? 'Try a different subject, grade or teacher.' : 'New courses appear here once teachers publish them.'}
        />
      )}
      {catalog.data?.items.map((c) => <CourseCard key={c.id} course={c} />)}

      {pages > 1 && (
        <View style={{ flexDirection: 'row', gap: space(3), marginTop: space(2) }}>
          <Button title="Previous" variant="secondary" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} style={{ flex: 1 }} />
          <Button title="Next" variant="secondary" disabled={page >= pages} onPress={() => setPage((p) => p + 1)} style={{ flex: 1 }} />
        </View>
      )}
    </Screen>
  );
}
