import { redirect } from 'next/navigation';
import AuthForm from '@/components/AuthForm';
import { getUser } from '@/lib/auth';

export const metadata = { title: 'Log in · Visitlens' };

export default async function Login({ searchParams }) {
  if (await getUser()) redirect('/');
  const { next } = await searchParams;
  return <AuthForm mode="login" next={typeof next === 'string' ? next : ''} />;
}
