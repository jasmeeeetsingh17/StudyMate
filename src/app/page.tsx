import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DemoButton } from '@/components/auth-form';
import { currentUser } from '@/server/page';

const FEATURES = [
    { title: 'Drag work onto real time', text: 'Your classes are already on the calendar, so you can see what’s left. Pull a task into a gap, stretch it, move it when plans change.', image: 'week', alt: 'A week with classes, study blocks and a list of tasks waiting to be scheduled' },
    { title: 'Everything for a course in one place', text: 'Assignments, exams, class times and lecture notes sit together. Open the course before a lecture and it’s all there.', image: 'course', alt: 'A course page with its tasks, class times and notes' },
    { title: 'See where the hours go', text: 'Focus sessions are logged against the task you’re on, so you know which course is getting your time and which one isn’t.', image: 'insights', alt: 'A chart of study time per day, split by course' },
];

const Shot = ({ name, alt, first = false }: { name: string; alt: string; first?: boolean }) => (
    <>
        <Image src={`/shots/${name}-light.png`} alt={alt} width={2560} height={1600} preload={first} sizes="(min-width: 1280px) 1200px, 95vw" className="block h-auto w-full dark:hidden" />
        <Image src={`/shots/${name}-dark.png`} alt={alt} width={2560} height={1600} sizes="(min-width: 1280px) 1200px, 95vw" className="hidden h-auto w-full dark:block" />
    </>
);
const FRAME = 'overflow-hidden rounded-xl border border-line-strong/70 bg-panel shadow-2xl shadow-black/10 lg:rounded-2xl';

export default async function Page() {
    if (await currentUser()) redirect('/today');
    return (
        <div className="mx-auto max-w-7xl px-4 text-base sm:px-8">
            <header className="flex h-18 items-center justify-between gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- a tiny vector file */}
                <span className="flex items-center gap-2.5 font-semibold"><img src="/icon.svg" alt="" className="size-7" />StudyMate</span>
                <nav className="flex gap-1.5" aria-label="Account"><Link className="btn-plain" href="/login">Log in</Link><Link className="btn-main" href="/signup">Sign up</Link></nav>
            </header>
            <main>
                <section className="pt-14 sm:pt-20">
                    <h1 className="max-w-3xl text-5xl leading-[1.02] tracking-[-0.045em] sm:text-7xl">Find the time to study for all of it</h1>
                    <p className="mt-5 max-w-xl text-lg text-muted">StudyMate puts your classes, coursework and exams on one calendar, then helps you fit the work into the hours you actually have.</p>
                    <div className="mt-8 flex flex-wrap items-center gap-2">
                        <Link href="/signup" className="btn-main h-11! px-5 text-base">Create a free account</Link>
                        <DemoButton className="btn-soft h-11! px-5 text-base" />
                    </div>
                    <p className="mt-3 text-sm text-muted">The demo opens with sample data. No email needed.</p>
                    <div className={`mt-14 ${FRAME}`}><Shot name="today" alt="Today in StudyMate: the task list beside the day’s schedule" first /></div>
                </section>
                {FEATURES.map(({ title, text, image, alt }) => (
                    <section key={title} className="grid items-end gap-x-10 gap-y-6 pt-24 sm:pt-32 lg:grid-cols-2">
                        <h2 className="max-w-md text-3xl leading-tight tracking-[-0.03em] sm:text-4xl">{title}</h2>
                        <p className="max-w-lg text-muted">{text}</p>
                        <div className={`lg:col-span-2 ${FRAME}`}><Shot name={image} alt={alt} /></div>
                    </section>
                ))}
                <section className="py-28 text-center sm:py-36">
                    <h2 className="text-4xl tracking-[-0.035em] sm:text-5xl">Plan this week in five minutes</h2>
                    <Link href="/signup" className="btn-main mt-7 h-11! px-5 text-base">Create a free account</Link>
                </section>
            </main>
            <footer className="flex justify-between border-t border-line-strong/60 py-6 text-sm text-muted"><span>StudyMate</span><a className="hover:text-ink" href="https://github.com/jasmeeeetsingh17/StudyMate">Source on GitHub</a></footer>
        </div>
    );
}
