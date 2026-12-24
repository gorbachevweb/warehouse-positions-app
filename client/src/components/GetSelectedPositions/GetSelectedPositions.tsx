import "./GetSelectedPositions.css"
import { useCallback } from "react";
import type { Dispatch, SetStateAction, SyntheticEvent } from "react";
import type { Position, Positions, Address } from "@my-app/shared/types/position.types";
import { apiClient } from "@/api/apiClient";
import toast from "react-hot-toast";



function GetSelectedPositions({ selectedPositions, setSelectedPositions }: { selectedPositions: Positions, setSelectedPositions: Dispatch<SetStateAction<Positions>> }) {

    function getUnitFromComment(amount: string | number) {
        if (!amount) {
            return 'шт.';
        }

        const stringAmount = typeof amount === "number" ? amount.toString() : amount

        const lowerCaseAmount = stringAmount.toLowerCase();

        if (lowerCaseAmount.includes('килограм') ||
            lowerCaseAmount.includes('кг')) {
            return 'кг.';
        }

        return 'шт.';
    }

    const handleRemovePosition = useCallback((positionId: Position["id"]) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();
            setSelectedPositions((prev) =>
                prev.filter((item) => String(item.id) !== String(positionId))
            );
        };
    }, [setSelectedPositions]);

    const handleClearSelectedPositions = useCallback((event: SyntheticEvent) => {
        event.preventDefault();
        setSelectedPositions([]);
    }, [setSelectedPositions]);

    type ComplectationPositionInfo = {
        positionName: Position['positionName'];
        unit: string;
        calculation_with_cartoons: string;
        production_date: Address['production_date'];
        pallet_addres: Address['pallet_addres'];
        condition: Address['condition'];
        comment: Address['comment'];
        weight: Position['positionWeight'];
    };

    const handleClickCreatePositionsExcelFileForComplectation = useCallback((event: SyntheticEvent) => {
        event.preventDefault();

        if (!confirm('Создать excel таблицу с выбранными позициями?')) {
            return;
        }

        const allPositionsInfo: ComplectationPositionInfo[] = selectedPositions.flatMap(
            (position) =>
                position.addresses.map((address) => ({
                    positionName: position.positionName,
                    unit: getUnitFromComment(position.positionAmount),
                    calculation_with_cartoons: `Расчет 1 палета: ${address.calculation_with_cartoons}`,
                    production_date: address.production_date,
                    pallet_addres: address.pallet_addres,
                    condition: address.condition,
                    comment: address.comment,
                    weight: position.positionWeight,
                }))
        );

        const exportPromise = apiClient
            .post('/post/createExcelWithSelectedPositions', {
                data: allPositionsInfo,
            })
            .then((response) => {
                console.log('Файл создан:', response.data);
                return response.data;
            });

        toast.promise(exportPromise, {
            loading: 'Создание таблицы для комплектации...',
            success: 'Таблица для комплектации создана',
            error: (err: unknown) => {
                const message =
                    (err as { response?: { data?: { error?: string } } })?.response?.data
                        ?.error || 'Не удалось создать таблицу для комплектации';
                console.error('Ошибка при создании:', err);
                return message;
            },
        });
    }, [selectedPositions]);

    return (
        <>
            {selectedPositions.length > 0 && (
                <div>
                    <div className="positionsExcelContainer">
                        <ul className="positionsExcelList">
                            {selectedPositions.map((position, index) => (
                                <li className="positionsExcelBlock" key={index}>
                                    <div className="positionsExcelElement"><p className="positionsExcelElement_positionName">Позиция: {position.positionName}</p>
                                        <button
                                            type="button"
                                            className="button removeSelectedPosition_button positionNameBlockMain_button"
                                            onClick={handleRemovePosition(position.id)}
                                            title={`Удалить "${position.positionName}" из списка`}
                                        ></button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="selectedPositionsActions">
                        <button className="button createPositionsExcelFileButton" type="button" onClick={handleClickCreatePositionsExcelFileForComplectation}>
                            Создать excel файл с списком для комплектации
                        </button>
                        <button type="button" className="button clearSelectedPositions_button" onClick={handleClearSelectedPositions}>
                            Очистить список
                        </button>
                    </div>
                </div>
            )}
        </>
    )
}


export default GetSelectedPositions