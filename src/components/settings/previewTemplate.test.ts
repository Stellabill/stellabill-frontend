import { describe, it, expect } from 'vitest';
import { PREVIEW_HTML } from './previewTemplate';
import { DEFAULT_THEME_TOKENS, type ThemeTokens } from '../../types/theme';

const PREVIEW_VIEWS = ['checkout', 'dashboard', 'receipt'] as const;

const TOKEN_CSS_VAR_MAP: Record<keyof ThemeTokens, string> = {
  primaryColor: '--primary',
  secondaryColor: '--secondary',
  backgroundColor: '--bg',
  surfaceColor: '--surface',
  textColor: '--text',
  mutedTextColor: '--text-muted',
  accentColor: '--accent',
  successColor: '--success',
  dangerColor: '--danger',
  fontFamily: '--font',
  headingFontFamily: '--font-heading',
  borderRadius: '--radius',
  borderColor: '--border',
  inputBg: '--input-bg',
  cardBg: '--card-bg',
};

function parsePreviewDocument(): Document {
  return new DOMParser().parseFromString(PREVIEW_HTML, 'text/html');
}

describe('PREVIEW_HTML', () => {
  it('starts with an HTML5 doctype followed by an <html root and closes cleanly', () => {
    expect(PREVIEW_HTML).toMatch(/^<!DOCTYPE html>\s*<html\b[^>]*>/i);
    expect(PREVIEW_HTML.trimEnd()).toMatch(/<\/html>$/i);

    const doc = parsePreviewDocument();
    expect(doc.documentElement.getAttribute('lang')).toBe('en');
    expect(doc.title).toBe('Theme Preview');
  });

  it('contains the three view roots and tab controls used by ThemePreview (checkout, dashboard, receipt)', () => {
    const doc = parsePreviewDocument();

    const tablist = doc.querySelector('[role="tablist"]');
    expect(tablist).not.toBeNull();

    const panels = Array.from(doc.querySelectorAll('.view-panel'));
    const tabs = Array.from(doc.querySelectorAll('.view-tab'));

    expect(panels).toHaveLength(PREVIEW_VIEWS.length);
    expect(tabs).toHaveLength(PREVIEW_VIEWS.length);

    for (const view of PREVIEW_VIEWS) {
      const panel = doc.getElementById('view-' + view);
      expect(panel).not.toBeNull();
      expect(panel?.classList.contains('view-panel')).toBe(true);
      expect(panel?.getAttribute('role')).toBe('tabpanel');

      const tab = doc.querySelector('[data-view="' + view + '"]');
      expect(tab).not.toBeNull();
      expect(tab?.getAttribute('role')).toBe('tab');
    }
  });

  it('activates the checkout view by default and leaves dashboard and receipt inactive', () => {
    const doc = parsePreviewDocument();

    expect(doc.getElementById('view-checkout')?.classList.contains('active')).toBe(true);
    expect(doc.querySelector('[data-view="checkout"]')?.classList.contains('active')).toBe(true);
    expect(doc.querySelector('[data-view="checkout"]')?.getAttribute('aria-selected')).toBe('true');

    for (const view of ['dashboard', 'receipt'] as const) {
      expect(doc.getElementById('view-' + view)?.classList.contains('active')).toBe(false);
      expect(doc.querySelector('[data-view="' + view + '"]')?.classList.contains('active')).toBe(
        false,
      );
      expect(
        doc.querySelector('[data-view="' + view + '"]')?.getAttribute('aria-selected'),
      ).toBe('false');
    }
  });

  it('registers a message listener for theme-tokens and switch-view and posts preview-ready', () => {
    const doc = parsePreviewDocument();
    const scripts = Array.from(doc.querySelectorAll('script'));
    expect(scripts).toHaveLength(1);

    const scriptContent = scripts[0].textContent ?? '';

    expect(scriptContent).toMatch(/window\.addEventListener\(\s*['"]message['"]/);
    expect(scriptContent).toContain("type === 'theme-tokens'");
    expect(scriptContent).toContain("type === 'switch-view'");
    expect(scriptContent).toContain('JSON.parse');
    expect(scriptContent).toMatch(
      /parent\.postMessage\(\s*\{\s*type:\s*['"]preview-ready['"]\s*\}\s*,\s*['"]\*['"]\s*\)/,
    );
  });

  it('defines and maps every ThemeTokens property to its CSS custom property', () => {
    const doc = parsePreviewDocument();
    const styleContent = doc.querySelector('style')?.textContent ?? '';
    const scriptContent = doc.querySelector('script')?.textContent ?? '';

    const tokenKeys = Object.keys(DEFAULT_THEME_TOKENS) as (keyof ThemeTokens)[];
    for (const key of tokenKeys) {
      const cssVar = TOKEN_CSS_VAR_MAP[key];
      expect(styleContent).toContain(cssVar + ':');
      expect(scriptContent).toContain("'" + cssVar + "': tokens." + key);
    }
  });

  it('contains no external <script src=...> references', () => {
    expect(PREVIEW_HTML).not.toMatch(/<script\b[^>]*\bsrc\s*=/i);

    const doc = parsePreviewDocument();
    expect(doc.querySelectorAll('script[src]')).toHaveLength(0);
    expect(doc.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(0);
  });
});
