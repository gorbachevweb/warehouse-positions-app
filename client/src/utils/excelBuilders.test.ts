import { describe, it, expect } from 'vitest';
import type { Position, Positions } from '@my-app/shared/types/position.types';
import { buildAllPositionsExcelMainData, buildInventoryExcelData, buildPositionsHistoryExcelData } from './excelBuilders';

const samplePositions: Position[] = [
    {
        id: 1,
        positionName: 'Болт М10',
        positionAmount: 100,
        positionWeight: 0.05,
        positionComment: '',
        sticker: '',
        stickerKamaz: '',
        positionHistory: [],
        addresses: [
            {
                id: 10,
                pallet_addres: 'A 111',
                condition: 'не брак',
                calculation_with_cartoons: '10x10',
                position_count: 60,
                production_date: '01.10.2026',
                manufacturer: '',
                comment: '',
            },
            {
                id: 11,
                pallet_addres: 'A123',
                condition: '100% брак',
                calculation_with_cartoons: '8x5',
                position_count: 40,
                production_date: '02.10.2026',
                manufacturer: '',
                comment: '',
            },
        ],
    },
];

describe('excelBuilders', () => {
    it('собирает общую информацию по позиции и склеивает адреса и состояния через запятую', () => {
        const result = buildAllPositionsExcelMainData(samplePositions);

        expect(result).toEqual([
            {
                positionName: 'Болт М10',
                positionAmount: 100,
                positionWeight: 0.05,
                positionAddressesName: 'A 111, A123',
                positionAddressesCondition: 'не брак, 100% брак',
            },
        ]);
    });



    it('фильтрует адреса по подстроке поиска для инвентаризации', () => {
        const result = buildInventoryExcelData(samplePositions, 'a111');

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({
            pallet_addres: 'A 111',
            positionName: 'Болт М10',
            calculation_with_cartoons: '10x10',
            position_count: 60,
            production_date: '01.10.2026',
        });
    });

    it('возвращает все адреса позиции, если фильтр не нашёл совпадений', () => {
        const result = buildInventoryExcelData(samplePositions, 'несуществующий');
        expect(result).toHaveLength(2);
    });
});

describe("buildPositionsHistoryExcelData", () => {
    it("собирает название, количество и историю для каждой позиции", () => {
        const mockPositions = [
            {
                id: 1,
                positionName: "Болт М10",
                positionAmount: 500,
                positionWeight: 0.05,
                positionComment: "Склад А",
                sticker: "bolts/m10",
                stickerKamaz: "kamaz/m10",
                addresses: [],
                positionHistory: [
                    {
                        id: 10,
                        dateOfChange: "01.12.2026",
                        countOfChange: "+500",
                        client: "Клиент 1",
                    },
                ],
            },
        ] as unknown as Positions;

        expect(buildPositionsHistoryExcelData(mockPositions)).toEqual([
            {
                positionName: "Болт М10",
                positionAmount: 500,
                positionHistory: [
                    {
                        id: 10,
                        dateOfChange: "01.12.2026",
                        countOfChange: "+500",
                        client: "Клиент 1",
                    },
                ],
            },
        ]);
    });

    it("возвращает пустой массив для пустого списка", () => {
        expect(buildPositionsHistoryExcelData([])).toEqual([]);
    });
});