// Works out the subject, priority and due date from what the student types.
import { addDays, toDayKey } from './dates';

const SUBJECT_KEYWORDS = {
    Mathematics: ['mathematics', 'maths', 'math', 'algebra', 'calculus', 'geometry', 'trigonometry', 'statistics', 'probability', 'integration', 'differentiation', 'matrices'],
    Physics: ['physics', 'mechanics', 'thermodynamics', 'optics', 'electromagnetism', 'kinematics', 'quantum', 'newton', "newton's"],
    Chemistry: ['chemistry', 'organic', 'inorganic', 'periodic', 'stoichiometry', 'titration'],
    Biology: ['biology', 'genetics', 'anatomy', 'botany', 'zoology', 'ecology', 'photosynthesis'],
    'Computer Science': ['computer', 'programming', 'coding', 'algorithm', 'algorithms', 'database', 'dbms', 'sql', 'python', 'java', 'javascript', 'react', 'networking'],
    English: ['english', 'grammar', 'essay', 'literature', 'poem', 'poetry', 'novel'],
    History: ['history', 'historical', 'revolution', 'civilization'],
    Geography: ['geography', 'climate', 'maps'],
    Economics: ['economics', 'microeconomics', 'macroeconomics', 'inflation'],
    Art: ['art', 'drawing', 'painting', 'sketching'],
};

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export const COMMON_SUBJECTS = Object.keys(SUBJECT_KEYWORDS);

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The first word that belongs to a known subject decides. Null when none does.
export const detectSubject = (text = '') => {
    const words = text.toLowerCase().split(/[^a-z']+/).filter(Boolean);
    for (const word of words) {
        const match = COMMON_SUBJECTS.find((name) => SUBJECT_KEYWORDS[name].includes(word));
        if (match) return match;
    }
    return null;
};

const extractPriority = (text) => {
    const pattern = /(?:^|\s)(?:!(high|medium|low)|(high|medium|low)\s+priority|(urgent))(?=\s|$)/i;
    const match = pattern.exec(text);
    if (!match) return { priority: 'Medium', rest: text };
    const level = match[3] ? 'high' : (match[1] || match[2]).toLowerCase();
    return { priority: capitalize(level), rest: text.replace(match[0], ' ') };
};

const extractDueDate = (text, now) => {
    const pattern = new RegExp(
        `(?:^|\\s)(?:(?:due|by|on)\\s+)?(?:(today|tomorrow)|(?:next\\s+)?(${WEEKDAYS.join('|')})|in\\s+(\\d{1,3})\\s+days?|(\\d{4}-\\d{2}-\\d{2}))(?=\\s|$)`,
        'i'
    );
    const match = pattern.exec(text);
    if (!match) return { dueDate: '', rest: text };

    let date;
    if (match[1]) {
        date = addDays(now, match[1].toLowerCase() === 'today' ? 0 : 1);
    } else if (match[2]) {
        const target = WEEKDAYS.indexOf(match[2].toLowerCase());
        // Always the next one, so "friday" typed on a Friday means a week away.
        date = addDays(now, ((target - now.getDay() + 7) % 7) || 7);
    } else if (match[3]) {
        date = addDays(now, Number(match[3]));
    } else {
        const [year, month, day] = match[4].split('-').map(Number);
        date = new Date(year, month - 1, day);
        // Reject impossible dates such as 2026-02-31.
        if (toDayKey(date) !== match[4]) return { dueDate: '', rest: text };
    }
    return { dueDate: toDayKey(date), rest: text.replace(match[0], ' ') };
};

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A subject the student already has, written out in full anywhere in the text.
const findOwnSubject = (text, ownSubjects) =>
    [...ownSubjects]
        .sort((a, b) => b.length - a.length)
        .find((name) => new RegExp(`(?:^|\\s)${escape(name)}(?=[\\s:]|$)`, 'i').test(text));

// "physics revise optics tomorrow urgent" ->
// { subject: "Physics", title: "Revise optics", dueDate: "...", priority: "High" }
export const parseQuickAdd = (text, { now = new Date(), subjects = [] } = {}) => {
    const { priority, rest: withoutPriority } = extractPriority(text);
    const { dueDate, rest } = extractDueDate(withoutPriority, now);
    const cleaned = rest.replace(/\s+/g, ' ').trim() || text.trim();

    const subject = findOwnSubject(cleaned, subjects) || detectSubject(cleaned) || '';
    // Drop a leading subject name ("Math homework") but keep a topic word ("Algebra homework").
    const names = [subject, ...(subject === 'Mathematics' ? ['maths', 'math'] : [])].filter(Boolean).map(escape);
    const leading = new RegExp(`^(?:${names.join('|')})[:\\s]+(?=\\S)`, 'i');
    const title = capitalize(names.length ? cleaned.replace(leading, '') : cleaned);

    return { subject, title, dueDate: dueDate || null, priority };
};
