import type {
  HandoutListQuery,
  HandoutRequestRow,
  ProfileUpdateInput,
  RegisterFormInput,
  StaffDetailsInput,
  StudentDetailsInput,
  UserProfile,
  ViewerUnitState,
  StudentFeed,
  ActivityEntry,
  ActivityQuery,
  Announcement,
  AnnouncementInput,
  AnnouncementListQuery,
  TeacherOverview,
  TeacherStudent,
  TeacherStudentsQuery,
  AdminCreateUserInput,
  AdminPaymentListQuery,
  AdminPaymentRow,
  BankDetails,
  BankDetailsInput,
  CatalogCourse,
  CatalogCourseDetail,
  CatalogQuery,
  StudentPayment,
  AdminCreateUserResponse,
  AdminListUsersInput,
  AdminUserRow,
  AuthResponse,
  AuthUser,
  ChangePasswordInput,
  CourseCreateInput,
  CourseListQuery,
  CourseSummary,
  CourseUpdateInput,
  LessonFormInput,
  UnitInput,
  UnitUpdateInput,
  ContinueWatchingItem,
  LearnLesson,
  LessonProgressInfo,
  LoginInput,
  ManagedCourse,
  PlaybackGrant,
  PlaybackProgressInput,
  PlaybackReportReason,
  YouTubeCheckResult,
  Paginated,
  RegisterInput,
  SessionInfo,
  ExpenseList,
  ExpenseListQuery,
  ExpenseRow,
  FinanceOverview,
  FinanceRange,
  PayoutListQuery,
  PayoutMethod,
  PayoutRow,
  TeacherEarnings,
  TeacherPaymentList,
  TeacherPaymentsQuery,
  TeacherStatement,
} from '@lms/shared';

export interface ApiClientOptions {
  baseUrl: string;
  /** Web: 'include' so httpOnly cookies are sent. */
  credentials?: RequestCredentials;
  /** Mobile: returns the access token from secure storage. */
  getToken?: () => Promise<string | null>;
  /** Extra headers on every request, e.g. { 'x-client-type': 'mobile' }. */
  headers?: Record<string, string>;
  /**
   * Called once when a request gets 401. Return true if the session was refreshed and the
   * request should be retried. Web: POST /auth/refresh (cookies). Mobile: refresh from secure storage.
   */
  refresh?: () => Promise<boolean>;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(apiErrorMessage(body) ?? `API error ${status}`);
  }

  /** Machine-readable code from the API, e.g. "PASSWORD_CHANGE_REQUIRED". */
  get code(): string | undefined {
    const b = this.body as { code?: unknown } | undefined;
    return typeof b?.code === 'string' ? b.code : undefined;
  }

  /** Per-field validation messages (from zod's flatten()), if any. */
  get fieldErrors(): Record<string, string[]> {
    const b = this.body as { fieldErrors?: Record<string, string[]> } | undefined;
    return b?.fieldErrors ?? {};
  }
}

function apiErrorMessage(body: unknown): string | undefined {
  const b = body as { message?: unknown; formErrors?: string[]; fieldErrors?: Record<string, string[]> } | undefined;
  if (typeof b?.message === 'string') return b.message;
  if (Array.isArray(b?.message)) return b.message.join(', ');
  const first = b?.formErrors?.[0] ?? Object.values(b?.fieldErrors ?? {})[0]?.[0];
  return first;
}

/** Auth routes never trigger an automatic refresh-and-retry. */
const NO_RETRY = /^\/auth\/(login|register|refresh|logout)/;

export function createApiClient(opts: ApiClientOptions) {
  let refreshing: Promise<boolean> | null = null;

  /** Concurrent 401s share one refresh call. */
  function refreshOnce(): Promise<boolean> {
    if (!opts.refresh) return Promise.resolve(false);
    refreshing ??= opts.refresh().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    retried = false,
    as: 'json' | 'blob' = 'json',
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const token = await opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${opts.baseUrl}${path}`, {
      method,
      headers,
      credentials: opts.credentials,
      body:
        body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });

    if (res.status === 401 && !retried && !NO_RETRY.test(path) && (await refreshOnce())) {
      return request<T>(method, path, body, true, as);
    }

    if (as === 'blob' && res.ok) return (await res.blob()) as T;
    const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
    if (!res.ok) throw new ApiError(res.status, data);
    return data as T;
  }

  return {
    get: <T>(path: string) => request<T>('GET', path),
    getBlob: (path: string) => request<Blob>('GET', path, undefined, false, 'blob'),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
    put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
    delete: <T>(path: string) => request<T>('DELETE', path),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** Typed wrappers for the auth and admin account routes. */
export function createAuthApi(api: ApiClient) {
  return {
    register: (input: RegisterInput | RegisterFormInput) => api.post<AuthResponse>('/auth/register', input),
    login: (input: LoginInput) => api.post<AuthResponse>('/auth/login', input),
    refresh: (refreshToken?: string) =>
      api.post<AuthResponse>('/auth/refresh', refreshToken ? { refreshToken } : {}),
    logout: (refreshToken?: string) => api.post<void>('/auth/logout', refreshToken ? { refreshToken } : {}),
    me: () => api.get<AuthUser>('/auth/me'),
    changePassword: (input: ChangePasswordInput) => api.post<AuthUser>('/auth/change-password', input),
    /** Own profile: phone, gender, grade, stream, medium, postal address. */
    profile: () => api.get<UserProfile>('/me/profile'),
    updateProfile: (input: ProfileUpdateInput) => api.patch<UserProfile>('/me/profile', input),
    /** "Complete your profile". Returns the updated user (needsDetails false once done). */
    completeDetails: (input: StudentDetailsInput | StaffDetailsInput) => api.post<AuthUser>('/me/details', input),
    sessions: () => api.get<SessionInfo[]>('/auth/sessions'),
    revokeSession: (id: string) => api.delete<void>(`/auth/sessions/${encodeURIComponent(id)}`),

    admin: {
      listUsers: (query: Partial<AdminListUsersInput> = {}) => {
        const qs = new URLSearchParams(
          Object.entries(query)
            .filter(([, v]) => v !== undefined && v !== '')
            .map(([k, v]) => [k, String(v)]),
        ).toString();
        return api.get<Paginated<AdminUserRow>>(`/admin/users${qs ? `?${qs}` : ''}`);
      },
      createUser: (input: AdminCreateUserInput) => api.post<AdminCreateUserResponse>('/admin/users', input),
      setUserStatus: (id: string, isActive: boolean) =>
        api.patch<AdminUserRow>(`/admin/users/${encodeURIComponent(id)}/status`, { isActive }),
      resetUserPassword: (id: string) =>
        api.post<AdminCreateUserResponse>(`/admin/users/${encodeURIComponent(id)}/reset-password`),
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;

function queryString(query: Record<string, unknown>): string {
  const qs = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  return qs ? `?${qs}` : '';
}

const id = encodeURIComponent;

/** Course authoring (teachers) and oversight (admins). Every mutation returns the updated course. */
export function createCoursesApi(api: ApiClient) {
  return {
    list: (query: Partial<CourseListQuery> = {}) =>
      api.get<Paginated<CourseSummary>>(`/courses/manage${queryString(query)}`),
    get: (courseId: string) => api.get<ManagedCourse>(`/courses/manage/${id(courseId)}`),
    activity: (courseId: string) => api.get<ActivityEntry[]>(`/courses/manage/${id(courseId)}/activity`),
    create: (input: CourseCreateInput) => api.post<ManagedCourse>('/courses', input),
    update: (courseId: string, input: CourseUpdateInput) =>
      api.patch<ManagedCourse>(`/courses/${id(courseId)}`, input),
    setPublished: (courseId: string, isPublished: boolean) =>
      api.patch<ManagedCourse>(`/courses/${id(courseId)}/publish`, { isPublished }),
    remove: (courseId: string) => api.delete<void>(`/courses/${id(courseId)}`),

    addUnit: (courseId: string, input: UnitInput) =>
      api.post<ManagedCourse>(`/courses/${id(courseId)}/units`, input),
    reorderUnits: (courseId: string, ids: string[]) =>
      api.put<ManagedCourse>(`/courses/${id(courseId)}/units/order`, { ids }),
    /** Change a unit's title and/or price. */
    updateUnit: (unitId: string, input: UnitUpdateInput) => api.patch<ManagedCourse>(`/units/${id(unitId)}`, input),
    removeUnit: (unitId: string) => api.delete<ManagedCourse>(`/units/${id(unitId)}`),

    addLesson: (unitId: string, input: LessonFormInput) =>
      api.post<ManagedCourse>(`/units/${id(unitId)}/lessons`, input),
    reorderLessons: (unitId: string, ids: string[]) =>
      api.put<ManagedCourse>(`/units/${id(unitId)}/lessons/order`, { ids }),
    updateLesson: (lessonId: string, input: Partial<LessonFormInput>) =>
      api.patch<ManagedCourse>(`/lessons/${id(lessonId)}`, input),
    removeLesson: (lessonId: string) => api.delete<ManagedCourse>(`/lessons/${id(lessonId)}`),

    checkYouTube: (url: string) => api.post<YouTubeCheckResult>('/youtube/check', { url }),
  };
}

export type CoursesApi = ReturnType<typeof createCoursesApi>;

/** Student lesson viewing and protected playback. */
export function createLearnApi(api: ApiClient) {
  return {
    lesson: (lessonId: string) => api.get<LearnLesson>(`/learn/lessons/${id(lessonId)}`),
    startPlayback: (lessonId: string, takeOver = false) =>
      api.post<PlaybackGrant>(`/learn/lessons/${id(lessonId)}/playback`, { takeOver }),
    /** Keeps playback alive and reports the parts watched since the last call. */
    heartbeat: (playbackId: string, progress: PlaybackProgressInput = {}) =>
      api.post<{ progress: LessonProgressInfo | null }>(`/learn/playback/${id(playbackId)}/heartbeat`, progress),
    continueWatching: () => api.get<ContinueWatchingItem[]>('/learn/continue'),
    stopPlayback: (playbackId: string) => api.delete<void>(`/learn/playback/${id(playbackId)}`),
    report: (playbackId: string, reason: PlaybackReportReason) =>
      api.post<void>(`/learn/playback/${id(playbackId)}/report`, { reason }),
  };
}

export type LearnApi = ReturnType<typeof createLearnApi>;

/** Course catalogue, enrollment and bank-slip payments (students), plus payment review (admins). */
export function createEnrollApi(api: ApiClient) {
  return {
    /** Students: ask for a unit's printed handout (fails with ADDRESS_REQUIRED without a profile address). */
    requestHandout: (unitId: string) => api.post<NonNullable<ViewerUnitState['handout']>>(`/units/${id(unitId)}/handout`),
    cancelHandout: (unitId: string) => api.delete<void>(`/units/${id(unitId)}/handout`),
    /** Teachers (their subjects) and admins (all): handouts to post. */
    handouts: (query: Partial<HandoutListQuery> = {}) => api.get<Paginated<HandoutRequestRow>>(`/handouts${queryString(query)}`),
    markHandoutPosted: (requestId: string) => api.post<HandoutRequestRow>(`/handouts/${id(requestId)}/posted`),

    catalog: (query: Partial<CatalogQuery> = {}) =>
      api.get<Paginated<CatalogCourse>>(`/catalog/courses${queryString(query)}`),
    course: (courseId: string) => api.get<CatalogCourseDetail>(`/catalog/courses/${id(courseId)}`),
    enrollFree: (courseId: string) => api.post<CatalogCourseDetail>(`/catalog/courses/${id(courseId)}/enroll`),
    myCourses: () => api.get<CatalogCourse[]>('/me/courses'),

    // Before an admin saves the account the API sends an empty body; treat that as "none", not "loading".
    bankDetails: () => api.get<BankDetails | null | undefined>('/payments/bank-details').then((b) => b ?? null),
    /** form: slip (File) + courseId, optional unitId (one unit; leave out to buy all units), reference, amount, paidAt. */
    submitSlip: (form: FormData) => api.post<StudentPayment>('/payments/manual', form),
    myPayments: () => api.get<StudentPayment[]>('/payments/mine'),
    slip: (paymentId: string) => api.getBlob(`/payments/${id(paymentId)}/slip`),

    admin: {
      payments: (query: Partial<AdminPaymentListQuery> = {}) =>
        api.get<Paginated<AdminPaymentRow>>(`/admin/payments${queryString(query)}`),
      approve: (paymentId: string) => api.post<AdminPaymentRow>(`/admin/payments/${id(paymentId)}/approve`),
      reject: (paymentId: string, reason: string) =>
        api.post<AdminPaymentRow>(`/admin/payments/${id(paymentId)}/reject`, { reason }),
      setBankDetails: (input: BankDetailsInput) => api.put<BankDetails>('/admin/settings/bank-details', input),
    },
  };
}

export type EnrollApi = ReturnType<typeof createEnrollApi>;

/** Announcements (everyone reads; teachers and admins post) and the admin activity trail. */
export function createCommunityApi(api: ApiClient) {
  return {
    announcements: (query: Partial<AnnouncementListQuery> = {}) =>
      api.get<Paginated<Announcement>>(`/announcements${queryString(query)}`),
    postAnnouncement: (input: AnnouncementInput) => api.post<Announcement>('/announcements', input),
    updateAnnouncement: (announcementId: string, input: AnnouncementInput) =>
      api.patch<Announcement>(`/announcements/${id(announcementId)}`, input),
    removeAnnouncement: (announcementId: string) => api.delete<void>(`/announcements/${id(announcementId)}`),

    /** Students: the dashboard "For you" cards (new lessons for their grade, upcoming seminars). */
    feed: () => api.get<StudentFeed>('/me/feed'),
    /** Students: close a "For you" card by its key. */
    dismissFeedCard: (key: string) => api.post<void>('/me/feed/dismiss', { key }),

    /** Admins only. */
    activity: (query: Partial<ActivityQuery> = {}) =>
      api.get<Paginated<ActivityEntry>>(`/admin/activity${queryString(query)}`),

    /** Teachers: students enrolled in their courses (no payment details). */
    teacherStudents: (query: Partial<TeacherStudentsQuery> = {}) =>
      api.get<Paginated<TeacherStudent>>(`/teacher/students${queryString(query)}`),
    teacherOverview: () => api.get<TeacherOverview>('/teacher/overview'),
  };
}

export type CommunityApi = ReturnType<typeof createCommunityApi>;

/**
 * Money. Teacher routes always return the signed-in teacher's own figures; admin routes are for
 * the super admin. Amounts in requests are rupees as typed; everything returned is in cents.
 */
export function createFinanceApi(api: ApiClient) {
  return {
    // teacher (own figures)
    earnings: (range: Partial<FinanceRange> = {}) => api.get<TeacherEarnings>(`/teacher/earnings${queryString(range)}`),
    teacherPayments: (query: Partial<TeacherPaymentsQuery> = {}) =>
      api.get<TeacherPaymentList>(`/teacher/payments${queryString(query)}`),
    myStatement: (range: Partial<FinanceRange> = {}) => api.get<TeacherStatement>(`/teacher/statement${queryString(range)}`),

    // super admin
    overview: (range: Partial<FinanceRange> = {}) => api.get<FinanceOverview>(`/admin/finance${queryString(range)}`),
    setTeacherShare: (teacherId: string, sharePercent: number | null) =>
      api.put<void>(`/admin/teachers/${encodeURIComponent(teacherId)}/share`, { sharePercent }),
    setCourseShare: (courseId: string, teacherSharePercent: number | null) =>
      api.put<void>(`/admin/courses/${encodeURIComponent(courseId)}/share`, { teacherSharePercent }),
    teacherStatement: (teacherId: string, range: Partial<FinanceRange> = {}) =>
      api.get<TeacherStatement>(`/admin/teachers/${encodeURIComponent(teacherId)}/statement${queryString(range)}`),
    payouts: (query: Partial<PayoutListQuery> = {}) => api.get<Paginated<PayoutRow>>(`/admin/payouts${queryString(query)}`),
    recordPayout: (input: PayoutForm) => api.post<PayoutRow>('/admin/payouts', input),
    adjustPayout: (input: PayoutAdjustmentForm) => api.post<PayoutRow>('/admin/payouts/adjustments', input),
    expenses: (query: Partial<ExpenseListQuery> = {}) => api.get<ExpenseList>(`/admin/expenses${queryString(query)}`),
    /** Fields: category, amount, spentOn, description; optional file "receipt". */
    addExpense: (form: FormData) => api.post<ExpenseRow>('/admin/expenses', form),
    updateExpense: (id: string, form: FormData) => api.patch<ExpenseRow>(`/admin/expenses/${encodeURIComponent(id)}`, form),
    deleteExpense: (id: string) => api.delete<void>(`/admin/expenses/${encodeURIComponent(id)}`),
    receipt: (id: string) => api.getBlob(`/admin/expenses/${encodeURIComponent(id)}/receipt`),
  };
}

/** What the payout forms send (rupees as typed). */
export interface PayoutForm {
  teacherId: string;
  amount: string;
  method: PayoutMethod;
  reference?: string;
  paidOn: string;
  note?: string;
}
export interface PayoutAdjustmentForm {
  teacherId: string;
  adjustsId?: string;
  amount: string;
  paidOn: string;
  note: string;
}

export type FinanceApi = ReturnType<typeof createFinanceApi>;
