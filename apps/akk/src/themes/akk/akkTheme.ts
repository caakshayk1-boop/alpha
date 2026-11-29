import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';
export const akkTheme=defineTheme({
 name:'akk', extends:neutralTheme,
 typography:{body:{family:'Geist',fallbacks:'sans-serif'},heading:{family:'Geist',fallbacks:'sans-serif'},code:{family:'monospace'}},
 tokens:{'--color-text-primary':'var(--color-ink)','--color-text-secondary':'var(--color-muted)','--color-background-surface':'var(--color-paper)','--color-background-page':'var(--color-paper)','--font-family-body':'var(--font-body)','--font-family-heading':'var(--font-display)'}
});
