/**
 * The color theme: "light", "dark", or "system" (follow the operating system).
 * The choice is kept in LocalStorage and set as `data-theme` on `<html>`; without the
 * attribute `variables.css` follows the system. `app.html` applies the stored choice before
 * the first paint, so there is no flash.
 */

/** The LocalStorage key of the theme. */
export const THEME_KEY = 'x-poll:theme';

export type Theme = 'light' | 'dark' | 'system';

/** Turns stored text into a theme; anything unknown means "system". */
export function parseTheme(value: string | null): Theme {
	return value === 'light' || value === 'dark' ? value : 'system';
}

/** Reads the stored theme. */
export function readTheme(storage: Pick<Storage, 'getItem'>): Theme {
	try {
		return parseTheme(storage.getItem(THEME_KEY));
	} catch {
		return 'system';
	}
}

/** Stores the theme ("system" removes the entry) and applies it to the page. */
export function applyTheme(
	theme: Theme,
	storage: Pick<Storage, 'setItem' | 'removeItem'>,
	root: Pick<HTMLElement, 'setAttribute' | 'removeAttribute'>
): void {
	if (theme === 'system') root.removeAttribute('data-theme');
	else root.setAttribute('data-theme', theme);

	try {
		if (theme === 'system') storage.removeItem(THEME_KEY);
		else storage.setItem(THEME_KEY, theme);
	} catch {
		// the theme still applies for this visit
	}
}
