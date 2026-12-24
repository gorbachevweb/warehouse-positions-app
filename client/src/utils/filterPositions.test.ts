import { describe, it, expect } from 'vitest';
import type { Position } from '@my-app/shared/types/position.types';
import { filterPositions } from './filterPositions';

const mockPositions: Position[] = [
    {
        id: 1,
        positionName: 'Болт М10-6gx40',
        positionAmount: 100,
        positionWeight: 0.05,
        positionComment: '',
        sticker: '',
        stickerKamaz: '',
        positionHistory: [],
        addresses: [
            {
                id: 10,
                pallet_addres: 'A111',
                condition: 'не брак',
                calculation_with_cartoons: '',
                position_count: 60,
                production_date: '01.10.2026',
                manufacturer: "",
                comment: ""
            },
            {
                id: 11,
                pallet_addres: 'A123',
                condition: 'не брак',
                calculation_with_cartoons: '',
                position_count: 40,
                production_date: '01.10.2026',
                manufacturer: "",
                comment: ""
            },
        ],
    },
    {
        id: 2,
        positionName: 'Гайка М8',
        positionAmount: 50,
        positionWeight: 0.02,
        positionComment: '',
        sticker: '',
        stickerKamaz: '',
        positionHistory: [],
        addresses: [
            {
                id: 20,
                pallet_addres: 'Б123',
                condition: '100% брак',
                calculation_with_cartoons: '',
                position_count: 50,
                production_date: '02.10.2026',
                manufacturer: "",
                comment: ""
            },
        ],
    },
];

describe('filterPositions', () => {
    it('возвращает исходный список, если фильтры пустые', () => {
        expect(filterPositions(mockPositions, '', '')).toEqual(mockPositions);
    });

    it('ищет по названию с учётом кириллицы м/х, пробелов и -6g', () => {
        const result = filterPositions(mockPositions, 'м10 x 40', '');
        expect(result).toHaveLength(1);
        expect(result[0]?.positionName).toBe('Болт М10-6gx40');
    });

    it('фильтрует позицию и оставляет только подходящие адреса паллет', () => {
        const result = filterPositions(mockPositions, '', '123');
        expect(result).toHaveLength(2);
        expect(result[0]?.addresses).toHaveLength(1);
        expect(result[0]?.positionName).toBe('Болт М10-6gx40');
        expect(result[0]?.addresses[0]?.pallet_addres).toBe('A123');
        expect(result[1]?.positionName).toBe('Гайка М8');
        expect(result[1]?.addresses[0]?.pallet_addres).toBe('Б123');
    });

    it('фильтрует позицию и адрес одновременно и оставляет только подходящие позиции с адреса', () => {
        const result = filterPositions(mockPositions, 'гайка', '123');
        expect(result).toHaveLength(1);
        expect(result[0]?.addresses).toHaveLength(1);
        expect(result[0]?.positionName).toBe('Гайка М8');
        expect(result[0]?.addresses[0]?.pallet_addres).toBe('Б123');
    });
});