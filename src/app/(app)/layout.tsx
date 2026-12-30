import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { getDb } from '@/server/db';
import { currentUser } from '@/server/page';
import { loadWorkspace } from '@/server/workspace';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
    const user = await currentUser();
    if (!user) redirect('/login');
    return <Shell initial={await loadWorkspace(await getDb(), user)}>{children}</Shell>;
}
