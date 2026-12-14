/**
 * Activity (audit log) categories shown to admins. Each maps to action-name prefixes,
 * e.g. "course.published" and "lesson.created" are both "content".
 */
export const ACTIVITY_CATEGORIES = ['content', 'announcements', 'payments', 'accounts', 'sign_in', 'video'] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const ACTIVITY_CATEGORY_PREFIXES: Record<ActivityCategory, readonly string[]> = {
  content: ['course.', 'unit.', 'lesson.'],
  announcements: ['announcement.'],
  payments: ['payment.', 'enrollment.', 'settings.', 'handout.', 'finance.'],
  accounts: ['user.', 'profile.'],
  sign_in: ['auth.'],
  video: ['video.'],
};

export const ACTIVITY_CATEGORY_LABEL: Record<ActivityCategory, string> = {
  content: 'Courses & lessons',
  announcements: 'Announcements',
  payments: 'Payments',
  accounts: 'Accounts',
  sign_in: 'Sign-ins',
  video: 'Video',
};

/** Human wording for each action, e.g. "published the course". */
export const ACTIVITY_ACTION_LABEL: Record<string, string> = {
  'course.created': 'created the course',
  'course.updated': 'edited the course details',
  'course.teacher_changed': 'changed the course teacher',
  'course.published': 'published the course',
  'course.unpublished': 'unpublished the course',
  'course.deleted': 'deleted the course',
  'unit.created': 'added a unit',
  'unit.updated': 'renamed a unit',
  'unit.deleted': 'deleted a unit',
  'unit.reordered': 'reordered the units',
  'lesson.created': 'added a lesson',
  'lesson.updated': 'edited a lesson',
  'lesson.deleted': 'deleted a lesson',
  'lesson.reordered': 'reordered lessons',
  'announcement.created': 'posted an announcement',
  'announcement.updated': 'edited an announcement',
  'announcement.deleted': 'deleted an announcement',
  'payment.slip_submitted': 'uploaded a payment slip',
  'payment.approved': 'approved a payment',
  'payment.rejected': 'rejected a payment',
  'enrollment.free': 'enrolled in a free course',
  'settings.bank_details_updated': 'updated the bank details',
  'handout.requested': 'asked for a printed handout',
  'handout.cancelled': 'cancelled a handout request',
  'handout.posted': 'marked a handout as posted',
  'profile.updated': 'updated their profile',
  'finance.payout_recorded': 'recorded a payout to a teacher',
  'finance.payout_adjusted': 'corrected a teacher payout',
  'finance.expense_added': 'added an expense',
  'finance.expense_updated': 'changed an expense',
  'finance.expense_deleted': 'deleted an expense',
  'finance.share_changed': 'changed a teacher share',
  'user.created': 'created an account',
  'user.activated': 'activated an account',
  'user.approved': 'approved a teacher account',
  'user.deactivated': 'deactivated an account',
  'user.password_reset_by_admin': 'reset a password',
  'auth.register': 'registered',
  'auth.login': 'signed in',
  'auth.login_failed': 'failed to sign in',
  'auth.logout': 'signed out',
  'auth.password_changed': 'changed their password',
  'auth.session_revoked': 'signed out a device',
  'auth.session_evicted': 'was signed out (device limit)',
  'auth.refresh_token_reuse': 'triggered a session security check',
  'video.play': 'started a video',
  'video.tamper': 'was flagged by the video player',
};
