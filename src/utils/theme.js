const KEY = 'studymate_theme';
const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export const getTheme = () => localStorage.getItem(KEY) || 'system';

const apply = () => {
    const theme = getTheme();
    const dark = theme === 'dark' || (theme === 'system' && darkQuery()?.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
};

export const setTheme = (theme) => {
    localStorage.setItem(KEY, theme);
    apply();
};

export const startTheme = () => {
    apply();
    darkQuery()?.addEventListener?.('change', apply);
};
