import "./ShowAddresses.css"
import { useCallback } from "react";
import type { SyntheticEvent } from "react";
import type { Address, Position } from "@my-app/shared/types/position.types";

import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { updateAddressInfoThunk, deleteAddressThunk } from '../../../store/slices/positionsSlice';
import toast from 'react-hot-toast';



function ShowAddresses({ positionAddresses, position }: { positionAddresses: Address[], position: Position; }) {

    type addressInfoTypes = {
        positionId: Position["id"];
        addressId: Address["id"];
        addressName: Address["pallet_addres"];
        positionName: Position["positionName"];
    }

    type positionIdAndNewValueTypes = {
        positionId: Position["id"];
        addressId: Address["id"];
        elementKey: string;
        positionName: Position["positionName"];
        elementValue: string | number;
        addresName: string;
    }

    const dispatch = useAppDispatch();
    const deletingAddressIds = useAppSelector((state) => state.positions.deletingAddressIds);

    const handleClickDeletePositionAddress = useCallback(async (addressInfo: addressInfoTypes, event: SyntheticEvent) => {
        event.preventDefault();

        const { positionId, addressId, addressName, positionName } = addressInfo;

        if (!confirm(`Удалить адрес ${addressName} позиции ${positionName}?`)) {
            console.log(`Адрес ${addressName} позиции ${positionName} не удален`);
            return;
        }

        try {
            await dispatch(deleteAddressThunk({ positionId, addressId })).unwrap();
            toast.success(`Адрес ${addressName} удалён`);
        } catch (errorMessage: any) {
            toast.error(typeof errorMessage === 'string' ? errorMessage : 'Не удалось удалить адрес');
        }
    }, [dispatch]);

    const handleClickChangeAddressInfo = useCallback(async (addressInfo: positionIdAndNewValueTypes, event: SyntheticEvent) => {
        event.preventDefault();

        const { positionId, addressId, elementKey, addresName, positionName, elementValue } = addressInfo;

        const promptTexts: Record<string, string> = {
            pallet_addres: `Введите новый адрес палета позиции "${positionName}"`,
            calculation_with_cartoons: `Введите новый расчет по коробкам позиции "${positionName}"`,
            position_count: `Введите новое количество деталей на палете позиции "${positionName}" паллета "${addresName}"`,
            condition: `Введите новое состояние деталей на палете позиции "${positionName}" паллета "${addresName}" (100% брак, 50% брак, не брак или другое значение)`,
            production_date: `Введите новую дату изготовления деталей на палете позиции "${positionName}" паллета "${addresName}"`,
            manufacturer: `Введите нового производителя деталей на палете позиции "${positionName}" паллета "${addresName}"`,
            comment: `Введите новый комментарий для палета позиции "${positionName}" паллета "${addresName}"`
        };

        const newElementValue = prompt(promptTexts[elementKey]);

        if (newElementValue === null) {
            console.log(`Изменение поля "${elementKey}" отменено`);
            return;
        }

        if (newElementValue && newElementValue !== String(elementValue ?? '')) {

            try {
                await dispatch(updateAddressInfoThunk({
                    positionId: positionId,
                    elementId: addressId,
                    positionKey: elementKey,
                    newAddressValue: newElementValue
                })).unwrap();

                toast.success(`Изменено поле позиции "${positionName}" с "${elementValue}" на "${newElementValue}"`);

                console.log(`Изменено поле "${elementKey}" позиции "${positionName}" с "${elementValue}" на "${newElementValue}"`);
            } catch (errorMessage: any) {
                toast.error(typeof errorMessage === 'string' ? errorMessage : `Не удалось изменить поле "${elementKey}" позиции "${positionName}" с "${elementValue}" на "${newElementValue}"`);
            }

        } else {
            toast.error(`Не удалось изменить поле позиции "${positionName}", введите корректные данные в поле ввода`);
            console.log(`Изменение поля "${elementKey}" отменено или значение не изменилось`);
        }
    }, [dispatch]);

    return (
        <>
            {positionAddresses.map((address) => {
                const isDeletingThisAddress = deletingAddressIds.some(
                    (id) => String(id) === String(address.id)
                );
                return (
                    <div className="currentPosition_block" key={address.id}>
                        <div className="currentPosition_block_element">
                            <p>Удаление адреса:</p>
                            <button
                                className="positionNameBlockMain_button currentPosition_block_element_button"
                                onClick={(event) => handleClickDeletePositionAddress({
                                    positionId: position.id,
                                    addressId: address.id,
                                    addressName: address.pallet_addres,
                                    positionName: position.positionName
                                }, event)}
                                disabled={isDeletingThisAddress}
                                style={{
                                    opacity: isDeletingThisAddress ? 0.5 : 1,
                                    cursor: isDeletingThisAddress ? 'not-allowed' : 'pointer',
                                }}
                                title={isDeletingThisAddress ? 'Удаление...' : `Удалить адрес ${address.pallet_addres}`}
                            ></button>
                        </div>
                        <ul className="currentPosition_list" id={address.id.toString()}>
                            <li className="currentPosition_element currentPosition_pallet_addres">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Номер адреса:</p>
                                    <p className="currentPosition_element_info">{address.pallet_addres}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "pallet_addres",
                                        positionName: position.positionName,
                                        elementValue: address.pallet_addres,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                            <li className="currentPosition_element currentPosition_calculation_with_cartoons">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Расчет по коробкам:</p>
                                    <p className="currentPosition_element_info">{address.calculation_with_cartoons}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "calculation_with_cartoons",
                                        positionName: position.positionName,
                                        elementValue: address.calculation_with_cartoons,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                            <li className="currentPosition_element currentPosition_position_count">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Количество:</p>
                                    <p className="currentPosition_element_info">{address.position_count}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "position_count",
                                        positionName: position.positionName,
                                        elementValue: address.position_count,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                            <li className="currentPosition_element currentPosition_condition">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Брак/Не брак:</p>
                                    <p className={"currentPosition_element_info currentPosition_element_info_colored" + (address.condition == "100% брак" ? ' currentPosition_element_info_100' : '') + (address.condition == "50% брак" ? ' currentPosition_element_info_50' : '') + (address.condition == "не брак" ? ' currentPosition_element_info_no' : '')}>{address.condition}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "condition",
                                        positionName: position.positionName,
                                        elementValue: address.condition,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                            <li className="currentPosition_element currentPosition_production_date">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Дата изготовления:</p>
                                    <p className="currentPosition_element_info">{address.production_date}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "production_date",
                                        positionName: position.positionName,
                                        elementValue: address.production_date,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                            <li className="currentPosition_element currentPosition_manufacturer">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Производитель:</p>
                                    <p className="currentPosition_element_info">{address.manufacturer}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "manufacturer",
                                        positionName: position.positionName,
                                        elementValue: address.manufacturer,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                            <li className="currentPosition_element currentPosition_comment">
                                <div className="currentPosition_element_block">
                                    <p className="currentPosition_element_title">Комментарий:</p>
                                    <p className="currentPosition_element_info">{address.comment}</p>
                                </div>

                                <button className="currentPosition_element_button"
                                    onClick={(event) => handleClickChangeAddressInfo({
                                        positionId: position.id,
                                        addressId: address.id,
                                        elementKey: "comment",
                                        positionName: position.positionName,
                                        elementValue: address.comment,
                                        addresName: address.pallet_addres
                                    }, event)}>
                                </button>

                            </li>
                        </ul>
                    </div>
                )
            })}
        </>
    )
}

export default ShowAddresses