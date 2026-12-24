import type { Position, Positions } from '@my-app/shared/types/position.types';

function normalizeSearchText(text: string): string {
    return text
        .replace(/\s+/g, '')
        .toLowerCase()
        .replace('-6g', '')
        .replace(/[мМ]/g, 'm')
        .replace('M', '')
        .replace('m', '')
        .replace(/[хХ]/g, 'x');
}

export function filterPositions(
    positions: Positions,
    searchName: string,
    searchAddress: string
): Position[] {
    const hasNameSearch = searchName !== '';
    const hasAddressSearch = searchAddress !== '';

    if (!hasNameSearch && !hasAddressSearch) {
        return positions;
    }

    const normalizedSearchName = normalizeSearchText(searchName);
    const normalizedSearchAddress = searchAddress.replace(/\s+/g, '').toLowerCase();

    return positions
        .filter((position) => {
            if (hasNameSearch) {
                const normalizedPositionName = normalizeSearchText(position.positionName);
                if (!normalizedPositionName.includes(normalizedSearchName)) {
                    return false;
                }
            }

            if (hasAddressSearch) {
                const hasMatchingAddress = position.addresses?.some((address) =>
                    address.pallet_addres.replace(/\s+/g, '').toLowerCase().includes(normalizedSearchAddress)
                );

                if (!hasMatchingAddress) {
                    return false;
                }
            }

            return true;
        })
        .map((position) => {
            if (hasAddressSearch) {
                const filteredAddresses = position.addresses.filter((address) =>
                    address.pallet_addres.replace(/\s+/g, '').toLowerCase().includes(normalizedSearchAddress)
                );

                return {
                    ...position,
                    addresses: filteredAddresses,
                };
            }

            return position;
        });
}