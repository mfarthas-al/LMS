'use client';

import type { CourseSummary, Paginated, TeacherStudent } from '@lms/shared';
import { GraduationCap, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  Table,
  tableHeadClass,
  tableRowClass,
  Toolbar,
} from '@/components/ui';
import { formatDate } from '@/features/payments/components/shared';
import { communityApi, coursesApi } from '@/lib/api';
import { apiErrors } from '@/lib/forms';

const PAGE_SIZE = 20;

/** Students enrolled in this teacher's courses (paid or free). No payment details. */
export default function Page() {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [courseId, setCourseId] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<TeacherStudent> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    coursesApi.list({ pageSize: 100 }).then((d) => setCourses(d.items), () => setCourses([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setError('');
    communityApi
      .teacherStudents({ courseId: courseId || undefined, search: query || undefined, page, pageSize: PAGE_SIZE })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(apiErrors(err).message));
    return () => {
      cancelled = true;
    };
  }, [courseId, query, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const filtered = !!(courseId || query);

  return (
    <>
      <PageHeader
        title="My students"
        description={
          data
            ? `${data.total.toLocaleString()} student${data.total === 1 ? '' : 's'} ${filtered ? 'match' : 'are studying'} your subjects.`
            : 'Students enrolled in your subjects.'
        }
      />
      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email" />
        <Select
          label="Subject"
          className="sm:w-72 [&_label]:sr-only"
          value={courseId}
          onChange={(e) => {
            setCourseId(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All my subjects</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
      </Toolbar>

      <Alert>{error}</Alert>

      {!data && !error && (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      )}

      {data?.items.length === 0 &&
        (filtered ? (
          <EmptyState icon={SearchX} title="No students match" description="Try another name or course." />
        ) : (
          <EmptyState
            icon={GraduationCap}
            title="No students yet"
            description="Students appear here once they enroll in one of your published subjects."
          />
        ))}

      {data && data.items.length > 0 && (
        <>
          <Table tableClassName="min-w-0 sm:min-w-[40rem]">
            <thead className={tableHeadClass}>
              <tr>
                <th>Student</th>
                <th className="hidden md:table-cell">Subjects</th>
                <th className="hidden sm:table-cell">Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.id} className={tableRowClass}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{s.name}</p>
                        <p className="truncate text-xs text-slate-500">{s.email}</p>
                        {/* On phones the course list moves under the name. */}
                        <div className="mt-1.5 flex flex-wrap gap-1.5 md:hidden">
                          {s.courses.map((c) => (
                            <Badge key={c.id} tone="brand">
                              {c.title}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden md:table-cell">
                    <div className="flex max-w-md flex-wrap gap-1.5">
                      {s.courses.map((c) => (
                        <Badge key={c.id} tone="brand">
                          {c.title}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap text-slate-600 sm:table-cell">{formatDate(s.firstEnrolledAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-4">
            <Pagination page={page} pages={pages} total={data.total} noun="students" onChange={setPage} />
          </div>
        </>
      )}
    </>
  );
}
