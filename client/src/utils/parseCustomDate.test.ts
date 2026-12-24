import { describe, it, expect } from 'vitest';
import { parseCustomDate } from './parseCustomDate';

describe('parseCustomDate', () => {
    it('парсит корректную дату в формате ДД.ММ.ГГГГ', () => {
        const result = parseCustomDate('22.11.2024');
        expect(result).toEqual(new Date(2024, 10, 22));
    });

    it('приводит двухзначный год к 2000-м', () => {
        const result = parseCustomDate('05.03.26');
        expect(result).toEqual(new Date(2026, 2, 5));
    });

    it('возвращает null при неверном формате или несуществующей дате', () => {
        expect(parseCustomDate('2024-11-22')).toBeNull();
        expect(parseCustomDate('31.02.2025')).toBeNull();
        expect(parseCustomDate('abc')).toBeNull();
    });
});