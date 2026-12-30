export const THEMES = { system: 'Match device', light: 'Light', dark: 'Dark' } as const;
export type Theme = keyof typeof THEMES;
const KEY = 'studymate_theme';

export const getTheme = (): Theme => {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
};
export const setTheme = (theme: Theme) => {
    localStorage.setItem(KEY, theme);
    window.dispatchEvent(new Event('studymate-theme'));
};

// Runs before the first paint, so the page never flashes in the wrong theme.
export const THEME_SCRIPT = `(()=>{const q=matchMedia('(prefers-color-scheme: dark)');const f=()=>{let t=null;try{t=localStorage.getItem('${KEY}')}catch{}document.documentElement.dataset.theme=t==='dark'||(t!=='light'&&q.matches)?'dark':'light'};f();q.addEventListener('change',f);addEventListener('studymate-theme',f)})()`;
