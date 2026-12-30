import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import { usePlanner } from '../planner';
import { parseQuickAdd } from '../utils/smartSuggestions';
import { formatDueDate } from '../utils/dates';

export default function QuickAdd() {
    const { subjects, addTask } = usePlanner();
    const [text, setText] = useState('');
    const parsed = text.trim() ? parseQuickAdd(text, { subjects: subjects.map((s) => s.name) }) : null;

    const submit = async (event) => {
        event.preventDefault();
        if (!parsed) return;
        const typed = text;
        setText('');
        if (await addTask({ ...parsed, title: parsed.title.slice(0, 200) })) {
            toast.success(parsed.subject ? `Added to ${parsed.subject}` : 'Task added');
        } else {
            setText(typed);
        }
    };

    return (
        <form onSubmit={submit}>
            <div className="panel flex items-center gap-2 p-2 focus-within:border-accent">
                <input
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    aria-label="Quick add a task"
                    aria-describedby="quick-add-help"
                    placeholder="Physics revise optics tomorrow urgent"
                    maxLength={300}
                    className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-lg placeholder:text-muted focus-visible:outline-none"
                />
                <button className="btn-primary px-3 sm:px-4" aria-label="Add task"><Plus size={18} /><span className="hidden sm:inline">Add task</span></button>
            </div>
            <p id="quick-add-help" className="mt-2 min-h-6 px-1 text-sm text-muted">
                {parsed ? (
                    <>
                        <span className="font-medium text-ink">{parsed.title}</span>
                        {' · '}{parsed.subject || 'No subject'}
                        {' · '}{parsed.dueDate ? formatDueDate(parsed.dueDate) : 'No due date'}
                        {parsed.priority !== 'Medium' && ` · ${parsed.priority} priority`}
                    </>
                ) : 'Write it the way you’d say it. The subject, day and priority are picked out for you.'}
            </p>
        </form>
    );
}
