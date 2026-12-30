import type { Metadata } from 'next';
import { CoursePage } from '@/components/pages-ui/course';

export const metadata: Metadata = { title: 'Course' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    return <CoursePage id={Number((await params).id)} />;
}
