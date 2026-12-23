import { redirect } from 'next/navigation';

// There is no public landing page: the app starts at the dashboard,
// which shows the sign-in popup when nobody is signed in.
export default function Home() {
  redirect('/dashboard');
}
