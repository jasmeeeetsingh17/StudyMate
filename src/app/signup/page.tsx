import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { currentUser } from '@/server/page';

export const metadata: Metadata = { title: 'Create an account' };
export default async function Page() {
    if (await currentUser()) redirect('/today');
    return <AuthForm mode="signup" />;
}
