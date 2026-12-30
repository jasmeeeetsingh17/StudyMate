import type { Metadata } from 'next';
import { NotePage } from '@/components/pages-ui/note';

export const metadata: Metadata = { title: 'Note' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    const id = Number((await params).id);
    return <NotePage key={id} id={id} />;
}
