import { redirect } from 'next/navigation';

/** Old placeholder route; the activity trail lives at /admin/activity. */
export default function Page() {
  redirect('/admin/activity');
}
