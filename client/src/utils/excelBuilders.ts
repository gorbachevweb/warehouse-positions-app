import type { Address, Position, Positions } from '@my-app/shared/types/position.types';

type PositionAllInfoRow = {
    positionName: Position['positionName'];
    positionAmount: Position['positionAmount'];
    positionWeight: Position['positionWeight'];
    positionAddressesName: Address['pallet_addres'];
    positionAddressesCondition: Address['condition'];
};

export function buildAllPositionsExcelMainData(positions: Positions): PositionAllInfoRow[] {
    return positions.map((position) => {
        const positionAddressesName = position.addresses
            .map((address) => address.pallet_addres)
            .join(', ');

        const positionAddressesCondition = position.addresses
            .map((address) => address.condition)
            .join(', ');

        return {
            positionName: position.positionName,
            positionAmount: position.positionAmount,
            positionWeight: position.positionWeight,
            positionAddressesName,
            positionAddressesCondition,
        };
    });
}

type InventoryAddressRow = {
    pallet_addres: Address['pallet_addres'];
    positionName: Position['positionName'];
    calculation_with_cartoons: Address['calculation_with_cartoons'];
    position_count: Address['position_count'];
    production_date: Address['production_date'];
};
export function buildInventoryExcelData(
    positions: Positions,
    searchAddressesList: string
): InventoryAddressRow[] {
    const normalizedSearch = searchAddressesList.replace(/\s+/g, '').toLowerCase();
    const rows: InventoryAddressRow[] = [];

    positions.forEach((position) => {
        const neededAddresses = position.addresses.filter((address) =>
            address.pallet_addres.replace(/\s+/g, '').toLowerCase().includes(normalizedSearch)
        );

        const addressesToProcess =
            neededAddresses.length > 0 ? neededAddresses : position.addresses;

        addressesToProcess.forEach((address) => {
            rows.push({
                pallet_addres: address.pallet_addres,
                positionName: position.positionName,
                calculation_with_cartoons: address.calculation_with_cartoons,
                position_count: address.position_count,
                production_date: address.production_date,
            });
        });
    });

    return rows;
}


type PositionHistoryExcelRow = {
    positionName: Position["positionName"];
    positionAmount: Position["positionAmount"];
    positionHistory: Position["positionHistory"];
};
export function buildPositionsHistoryExcelData(
    positions: Positions
): PositionHistoryExcelRow[] {
    return positions.map((position) => ({
        positionName: position.positionName,
        positionAmount: position.positionAmount,
        positionHistory: position.positionHistory,
    }));
}