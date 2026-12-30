// Earlier versions of StudyMate kept tasks in this browser as "tasks_<user id>".
const DONE_KEY = 'studymate_imported';

const readJson = (key) => {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
};

const toTimestamp = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
};

const convert = (task) => ({
    title: String(task.topic || task.title || task.subject || 'Untitled task').trim().slice(0, 200) || 'Untitled task',
    subject: String(task.subject || '').trim().slice(0, 60),
    notes: String(task.notes || '').slice(0, 5000),
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) ? task.dueDate : null,
    priority: ['High', 'Medium', 'Low'].includes(task.priority) ? task.priority : 'Medium',
    completedAt: task.completed ? toTimestamp(task.completedAt || task.updatedAt) : null,
});

// One entry per old account, because several people may have used this browser.
export const findLegacyLists = () => {
    const imported = readJson(DONE_KEY) || [];
    return Object.keys(localStorage)
        .filter((key) => key.startsWith('tasks_') && !imported.includes(key))
        .map((key) => ({ key, tasks: readJson(key) }))
        .filter(({ tasks }) => Array.isArray(tasks) && tasks.length > 0)
        .map(({ key, tasks }) => ({ key, tasks: tasks.filter(Boolean).slice(0, 2000).map(convert) }));
};

// The old copy is left where it is; it is only remembered as imported.
export const markImported = (key) =>
    localStorage.setItem(DONE_KEY, JSON.stringify([...(readJson(DONE_KEY) || []), key]));
