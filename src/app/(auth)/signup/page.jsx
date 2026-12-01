import { redirect } from 'next/navigation';
import AuthForm from '@/components/AuthForm';
import { getUser } from '@/lib/auth';

export const metadata = { title: 'Sign up · Visitlens' };

export default async function Signup() {
  if (await getUser()) redirect('/');
  return <AuthForm mode="signup" />;
}
