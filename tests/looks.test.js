import { describe, it, expect } from 'vitest';
import { THEMES, THEME, SKINS, COLORS } from '../src/config.js';
import { PALETTE_SIZE } from '../src/level.js';
import { t, setLang } from '../src/i18n.js';

describe('оформление: темы и скины', () => {
  it('у каждой темы из списка есть палитра на все цвета змеек и название RU/EN', () => {
    for (const lang of ['ru', 'en']) {
      setLang(lang);
      for (const { id } of THEME.list) {
        expect(typeof t('theme_' + id), id).toBe('string');
        if (id === 'auto') continue; // «Авто» — не палитра, а чередование base/on
        expect(THEMES[id], id).toBeTruthy();
        expect(THEMES[id].snake.length, id).toBeGreaterThanOrEqual(PALETTE_SIZE);
        expect(typeof t('theme_' + id), id).toBe('string');
      }
      for (const { id } of SKINS.list) expect(typeof t('skin_' + id), id).toBe('string');
    }
    setLang('ru');
  });

  it('первая тема и первый скин бесплатны, цены растут', () => {
    for (const list of [THEME.list.filter((x) => x.id !== 'auto'), SKINS.list]) {
      expect(list[0].stars).toBe(0);
      for (let i = 1; i < list.length; i++) expect(list[i].stars).toBeGreaterThan(list[i - 1].stars);
    }
  });

  it('«Авто» чередует существующие темы, неон — среди них', () => {
    expect(THEME.list[0].id).toBe('auto');
    expect(THEMES[THEME.auto.base]).toBeTruthy();
    expect(THEMES[THEME.auto.on]).toBeTruthy();
    expect(THEME.list.some((x) => x.id === THEME.auto.on)).toBe(true);
  });

  it('скин задаёт толщину, «трубка» — полую середину меньше толщины', () => {
    for (const s of SKINS.list) {
      expect(s.width).toBeGreaterThan(0);
      expect(s.hollow).toBeGreaterThanOrEqual(0);
      expect(s.hollow).toBeLessThan(1);
    }
    expect(COLORS.lineScale).toBe(1);
  });
});
