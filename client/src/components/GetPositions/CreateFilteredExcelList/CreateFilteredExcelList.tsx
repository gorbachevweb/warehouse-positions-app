import { useCallback } from "react";
import type { SyntheticEvent } from "react";
import type { Position, Positions } from "@my-app/shared/types/position.types";
import { apiClient } from "@/api/apiClient";
import toast from "react-hot-toast";


function CreateFilteredExcelList({ filteredPositions }: { filteredPositions: Positions }) {

    type currentPositionInfoType = Pick<Position,
        "positionName" |
        "positionAmount" |
        "positionWeight"
    >;

    const handleClickCreateFilteredExcelList = useCallback((event: SyntheticEvent) => {
        event.preventDefault();

        if (!confirm('Создать excel таблицу с остатками?')) {
            return;
        }

        const allPositionsInfo: currentPositionInfoType[] = filteredPositions.map((position) => ({
            positionName: position.positionName,
            positionAmount: position.positionAmount,
            positionWeight: position.positionWeight,
        }));

        const exportPromise = apiClient
            .post('/post/createFilteredExcelList', {
                data: allPositionsInfo,
            })
            .then((response) => {
                console.log('Файл создан:', response.data);
                return response.data;
            });

        toast.promise(exportPromise, {
            loading: 'Создание таблицы с остатками...',
            success: 'Таблица с остатками создана',
            error: (err: unknown) => {
                const message =
                    (err as { response?: { data?: { error?: string } } })?.response?.data
                        ?.error || 'Не удалось создать таблицу с остатками';
                console.error('Ошибка при создании:', err);
                return message;
            },
        });
    }, [filteredPositions]);

    return (
        <>
            <button className="button createFilteredExcelListButton" type="button" onClick={handleClickCreateFilteredExcelList} >Создать excel файл<br />с остатками</button>
        </>
    )
}


export default CreateFilteredExcelList