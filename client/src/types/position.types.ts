import type { Address, Position, PositionHistory } from "@my-app/shared/types/position.types";

export interface PositionCreate extends Omit<Position, "id" | "addresses" | "positionHistory"> {
    addresses: FormsDataEntriesType[];
    positionHistory: FirstPositionHistory[];
}

export type FormsDataEntriesType = Pick<Address,
    "pallet_addres" |
    "calculation_with_cartoons" |
    "position_count" |
    "condition" |
    "production_date" |
    "manufacturer" |
    "comment">

export interface PositionHistoryCreate extends Omit<PositionHistory, "id"> { }

export interface FirstPositionHistory extends Omit<PositionHistory, "id" | "dateOfChange"> {
    dateOfChange: "Первое количество:";
}