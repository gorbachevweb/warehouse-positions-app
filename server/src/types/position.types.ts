import { Address, Position } from "@my-app/shared/types/position.types";

export type allPositionsInfoTypes = {
    positionName: Position["positionName"];
    unit: string;
    calculation_with_cartoons: Address["calculation_with_cartoons"];
    production_date: Address["production_date"];
    pallet_addres: Address["pallet_addres"];
    condition: Address["condition"];
}