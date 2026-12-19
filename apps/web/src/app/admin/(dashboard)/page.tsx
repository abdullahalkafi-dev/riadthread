import { redirect } from 'next/navigation';

/** Enquiries are what the owner opens the dashboard for, so that is the first page. */
export default function AdminHome() {
  redirect('/admin/enquiries');
}
