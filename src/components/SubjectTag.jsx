export const subjectColor = (subject) => (subject?.color ? `var(--s${subject.color})` : 'var(--muted)');

export default function SubjectTag({ subject }) {
    if (!subject) return null;
    return (
        <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: subjectColor(subject) }} />
            <span className="truncate">{subject.name}</span>
        </span>
    );
}
