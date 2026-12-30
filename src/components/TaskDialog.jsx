import { useState } from 'react';
import { useNavigate } from 'react-router';
import toast from 'react-hot-toast';
import { Copy, Plus, Timer, Trash2, X } from 'lucide-react';
import { usePlanner } from '../planner';
import { useFocusTimer } from '../focusTimer';
import { COMMON_SUBJECTS, detectSubject } from '../utils/smartSuggestions';
import Dialog from './Dialog';

// `task` is an existing task, or just the starting values of a new one.
export default function TaskDialog({ task, onClose }) {
    const { subjects, subjectOf, addTask, updateTask, deleteTasks } = usePlanner();
    const timer = useFocusTimer();
    const navigate = useNavigate();
    const isNew = !task.id;

    const [form, setForm] = useState({
        title: task.title ?? '',
        subject: subjectOf(task)?.name ?? '',
        dueDate: task.dueDate ?? '',
        priority: task.priority ?? 'Medium',
        notes: task.notes ?? '',
        steps: task.steps ?? [],
    });
    const [newStep, setNewStep] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    const set = (changes) => setForm((current) => ({ ...current, ...changes }));
    const field = (name) => ({ id: name, value: form[name], onChange: (event) => set({ [name]: event.target.value }) });
    const setStep = (index, changes) =>
        set({ steps: form.steps.map((step, i) => (i === index ? { ...step, ...changes } : step)) });
    const addStep = () => {
        if (!newStep.trim()) return;
        set({ steps: [...form.steps, { title: newStep.trim(), done: false }] });
        setNewStep('');
    };

    const suggestion = form.subject ? null : detectSubject(form.title);
    const options = [...new Set([...subjects.map((s) => s.name), ...COMMON_SUBJECTS])];

    const values = () => ({
        ...form,
        dueDate: form.dueDate || null,
        steps: [...form.steps, { title: newStep, done: false }]
            .map((step) => ({ title: step.title.trim(), done: step.done }))
            .filter((step) => step.title),
    });

    const submit = async (event) => {
        event.preventDefault();
        if (!form.title.trim()) {
            setError('Give the task a title.');
            return;
        }
        setSaving(true);
        const saved = isNew ? await addTask(values()) : await updateTask(task.id, values());
        setSaving(false);
        if (saved) {
            toast.success(isNew ? 'Task added' : 'Changes saved');
            onClose();
        }
    };

    const duplicate = async () => {
        const copy = values();
        copy.steps = copy.steps.map((step) => ({ ...step, done: false }));
        if (await addTask({ ...copy, title: `${copy.title.trim().slice(0, 190)} (copy)` })) {
            toast.success('Copy added');
            onClose();
        }
    };

    return (
        <Dialog title={isNew ? 'New task' : 'Edit task'} onClose={onClose}>
            <form onSubmit={submit} noValidate className="space-y-4">
                <div>
                    <label className="label" htmlFor="title">Title</label>
                    <input {...field('title')} autoFocus={isNew} className="field" maxLength={200} aria-invalid={Boolean(error)} aria-describedby="title-error" />
                    <p id="title-error" role="alert" className="text-sm text-danger">{form.title.trim() ? '' : error}</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label className="label" htmlFor="subject">Subject</label>
                        <input {...field('subject')} list="subject-options" className="field" maxLength={60} autoComplete="off" />
                        <datalist id="subject-options">{options.map((name) => <option key={name} value={name} />)}</datalist>
                        {suggestion && (
                            <button type="button" className="mt-1 min-h-8 text-left text-sm font-medium text-accent underline underline-offset-2" onClick={() => set({ subject: suggestion })}>
                                Use {suggestion}
                            </button>
                        )}
                    </div>
                    <div>
                        <label className="label" htmlFor="dueDate">Due date</label>
                        <input {...field('dueDate')} type="date" className="field" />
                    </div>
                    <div>
                        <label className="label" htmlFor="priority">Priority</label>
                        <select {...field('priority')} className="field">
                            <option>High</option><option>Medium</option><option>Low</option>
                        </select>
                    </div>
                </div>

                <fieldset>
                    <legend className="label">Steps</legend>
                    <ul>
                        {form.steps.map((step, index) => (
                            <li key={index} className="flex items-center gap-2">
                                <input
                                    type="checkbox" className="size-4.5 shrink-0 accent-(--accent)"
                                    aria-label={`Step ${index + 1} done`} checked={step.done}
                                    onChange={(event) => setStep(index, { done: event.target.checked })}
                                />
                                <input
                                    className="min-h-10 min-w-0 flex-1 rounded-md bg-transparent px-2 hover:bg-sunken"
                                    aria-label={`Step ${index + 1}`} value={step.title} maxLength={200}
                                    onChange={(event) => setStep(index, { title: event.target.value })}
                                />
                                <button type="button" className="icon-btn" aria-label={`Remove step ${index + 1}`} onClick={() => set({ steps: form.steps.filter((_, i) => i !== index) })}>
                                    <X size={16} />
                                </button>
                            </li>
                        ))}
                    </ul>
                    <div className="flex gap-2">
                        <input
                            className="field" aria-label="New step" placeholder="Break it into smaller steps" value={newStep} maxLength={200}
                            onChange={(event) => setNewStep(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') { event.preventDefault(); addStep(); }
                            }}
                        />
                        <button type="button" className="btn-quiet px-3" onClick={addStep} aria-label="Add step"><Plus size={18} /></button>
                    </div>
                </fieldset>

                <div>
                    <label className="label" htmlFor="notes">Notes</label>
                    <textarea {...field('notes')} rows={3} maxLength={5000} className="field" />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!isNew && (
                        <div className="-ml-2 flex">
                            <button type="button" className="icon-btn" title="Focus on this task" aria-label="Focus on this task" disabled={task.completed || timer.started} onClick={() => { timer.setTaskId(task.id); onClose(); navigate('/focus'); }}><Timer size={19} /></button>
                            <button type="button" className="icon-btn" title="Duplicate" aria-label="Duplicate" onClick={duplicate}><Copy size={18} /></button>
                            <button type="button" className="icon-btn" title="Delete" aria-label="Delete" onClick={() => { deleteTasks([task.id]); onClose(); }}><Trash2 size={18} /></button>
                        </div>
                    )}
                    <div className="ml-auto flex gap-2">
                        <button type="button" className="btn-quiet" onClick={onClose}>Cancel</button>
                        <button className="btn-primary" disabled={saving}>{isNew ? 'Add task' : 'Save changes'}</button>
                    </div>
                </div>
            </form>
        </Dialog>
    );
}
