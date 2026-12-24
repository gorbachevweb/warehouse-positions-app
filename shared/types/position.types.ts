export interface Address {
    pallet_addres: string;
    calculation_with_cartoons: string;
    position_count: number | string;
    condition: string;
    production_date: string;
    manufacturer: string;
    comment: string;
    id: number | string;
}

export interface PositionHistory {
    id: number | string;
    dateOfChange: string;
    countOfChange: string;
    client: string;
}

export interface Position {
    id: number | string;
    positionName: string;
    sticker: string;
    stickerKamaz: string;
    addresses: Address[];
    positionAmount: number | string;
    positionComment: string;
    positionHistory: PositionHistory[];
    positionWeight: number | string;
}

export type Positions = Position[];