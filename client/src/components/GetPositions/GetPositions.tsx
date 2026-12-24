import { useEffect, useState, useMemo, useCallback } from "react";
import "./GetPositions.css"

import { fetchPositionsThunk, deletePositionThunk, updatePositionMainInfoThunk, deletePositionHistoryThunk, addPositionHistoryThunk, addPalletAddress, updateHistoryEntry } from '../../store/slices/positionsSlice';

import type { SyntheticEvent } from "react";
import type { Position, PositionHistory, Positions } from "@my-app/shared/types/position.types";
import GetSelectedPositions from '../GetSelectedPositions/GetSelectedPositions'
import CreateFilteredExcelList from './CreateFilteredExcelList/CreateFilteredExcelList'
import ShowAddresses from './ShowAddresses/ShowAddresses'
import toast from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from "../../store/hooks";

import { parseCustomDate } from "@/utils/parseCustomDate";
import { validateStickerPath } from "@/utils/validateStickerPath";
import { filterPositions } from "@/utils/filterPositions";
import { buildAllPositionsExcelMainData, buildInventoryExcelData, buildPositionsHistoryExcelData } from "@/utils/excelBuilders";
import { apiClient } from "@/api/apiClient";

function GetPositions() {
    const dispatch = useAppDispatch();
    const deletingPositionIds = useAppSelector((state) => state.positions.deletingPositionIds);
    const deletingHistoryIds = useAppSelector((state) => state.positions.deletingHistoryIds);
    const addingHistoryToPositionIds = useAppSelector((state) => state.positions.addingHistoryToPositionIds);

    const [selectedPositions, setSelectedPositions] = useState<Positions>([]);
    const [showSelectExcelButton, setShowSelectExcelButton] = useState(false);

    const { list, loading, error } = useAppSelector((state) => state.positions);

    const positions = list;

    const [searchPositionsList, setSearchPositionsList] = useState('');
    const [searchAddressesList, setSearchAddressesList] = useState('');
    const [visiblePositionHistoryId, setVisiblePositionHistoryId] = useState<Position["id"] | null>(null);


    const filteredPositions: Position[] = useMemo(
        () => filterPositions(positions, searchPositionsList, searchAddressesList),
        [positions, searchPositionsList, searchAddressesList]
    );

    const handleClickShowHistory = useCallback((id: Position["id"]) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();
            setVisiblePositionHistoryId(prev => prev === id ? null : id);
        };
    }, []);

    const handleClickSearchByName = useCallback((event: SyntheticEvent) => {
        let filter = (event.target as HTMLInputElement).value;
        setSearchPositionsList(filter);
    }, [])


    const handleClickSearchByPallet = useCallback((event: SyntheticEvent) => {
        let filter = (event.target as HTMLInputElement).value;
        setSearchAddressesList(filter);
    }, [])


    const updatePositions = useCallback(() => {
        dispatch(fetchPositionsThunk());
    }, [dispatch]);


    useEffect(() => {
        updatePositions();
    }, [updatePositions]);


    const handleClickDeletePosition = useCallback(async (event: SyntheticEvent) => {
        event.preventDefault();

        const target = event.currentTarget as HTMLElement;
        const positionId = target.dataset["positionid"];
        const positionName = target.dataset["positionname"];

        if (!positionId) {
            console.warn('Не найден data-positionid');
            return;
        }

        if (confirm(`Удалить позицию ${positionName}?`)) {
            try {
                await dispatch(deletePositionThunk(positionId)).unwrap();
                toast.success(`Удалена позиция ${positionName}`);
                console.log(`Удалена позиция ${positionName}`);
            } catch (errorMessage: unknown) {
                toast.error(
                    typeof errorMessage === 'string'
                        ? errorMessage
                        : `Не удалось удалить позицию ${positionName}`
                );
            }
        } else {
            console.log(`Позиция ${positionName} не удалена`);
        }
    }, [dispatch]);

    const handleClickDeleteHistory = useCallback(
        async (event: SyntheticEvent) => {
            event.preventDefault();

            const target = event.currentTarget as HTMLElement;
            const positionName = target.dataset["positionname"] ?? '';
            const historyId = target.dataset["historyid"];

            if (!historyId) {
                console.warn('Не найден data-historyid');
                return;
            }

            if (confirm(`Удалить историю позиции ${positionName}?`)) {
                try {
                    await dispatch(deletePositionHistoryThunk(historyId)).unwrap();
                    toast.success(`Удалена история позиции ${positionName}`);
                    console.log(`Удалена история позиции ${positionName}`);
                } catch (errorMessage: unknown) {
                    toast.error(
                        typeof errorMessage === 'string'
                            ? errorMessage
                            : `Не удалось удалить историю позиции ${positionName}`
                    );
                }
            } else {
                console.log(`История позиции ${positionName} не удалена`);
            }
        },
        [dispatch]
    );

    const handleClickAddPallet = useCallback(
        (event: SyntheticEvent) => {
            event.preventDefault();

            const positionId = (event.currentTarget as HTMLElement).dataset['positionid']
                ?? (event.target as HTMLElement).dataset['positionid'];

            if (!positionId) {
                toast.error('Не найден ID позиции');
                return;
            }

            if (!confirm('Добавить пустой палет?')) {
                return;
            }

            const addPalletPromise = dispatch(addPalletAddress(positionId))
                .unwrap()
                .then((result) => {
                    console.log('Данные обновлены:', result);
                    return result;
                });

            toast.promise(addPalletPromise, {
                loading: 'Добавление палета...',
                success: 'Палет добавлен',
                error: (err: unknown) => {
                    const message = typeof err === 'string' ? err : 'Не удалось добавить палет';
                    console.error('Ошибка обновления:', err);
                    return message;
                },
            });
        },
        [dispatch]
    );

    const handleClickAddPositionHistory = useCallback(async (event: SyntheticEvent) => {
        event.preventDefault();

        const positionId = (event.target as HTMLInputElement).dataset["positionid"];

        if (!positionId) {
            console.warn('Не найден data-positionid');
            return;
        }

        if (confirm('Добавить историю?')) {
            try {
                await dispatch(addPositionHistoryThunk(positionId)).unwrap();
                toast.success('Добавлена пустая запись истории');
                console.log('Добавлена история');
            } catch (errorMessage: unknown) {
                toast.error(
                    typeof errorMessage === 'string'
                        ? errorMessage
                        : 'Не удалось добавить историю'
                );
            }
        } else {
            console.log('Добавление истории отменено');
        }
    }, [dispatch]);

    const handleClickOpenSticker = useCallback((stickerPath: string) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();

            const updatetStickerPath = stickerPath.replace(/\\/g, '/') + '.docx';

            const validation = validateStickerPath(updatetStickerPath);

            if (!validation.isValid) {
                toast.error(validation.error || 'Некорректный путь к наклейке');
                return;
            }

            const openPromise = apiClient
                .post('/post/openSticker', { stickerPath: updatetStickerPath })
                .then((response) => {
                    console.log('Наклейка открыта:', {
                        stickerPath: updatetStickerPath,
                        data: response.data,
                    });
                    return response.data;
                });

            toast.promise(openPromise, {
                loading: 'Открытие наклейки...',
                success: 'Наклейка открыта',
                error: (err: unknown) => {
                    const message =
                        (err as { response?: { data?: { error?: string } } })?.response?.data
                            ?.error || 'Не удалось открыть файл с наклейкой';
                    console.error('Файл с наклейкой не открыт:', {
                        stickerPath: updatetStickerPath,
                        error: err,
                    });
                    return message;
                },
            });
        };
    }, []);

    const handleClickCreateExcelWithMainInfo = useCallback((positions: Positions) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();

            if (!confirm('Создать excel таблицу с основной информацией? (название позиции, количество позиции, адреса позиции, состояние брак/не брак, вес одной детали)')) {
                return;
            }

            const positionsWithMainInfo = buildAllPositionsExcelMainData(positions);

            const exportPromise = apiClient
                .post('/post/createFilteredExcelListWithAllInfo', {
                    data: positionsWithMainInfo,
                })
                .then((response) => {
                    console.log('Файл создан:', response.data);
                    return response.data;
                });

            toast.promise(exportPromise, {
                loading: 'Создание Excel-таблицы...',
                success: 'Таблица с основной информацией создана',
                error: (err: unknown) => {
                    const message =
                        (err as { response?: { data?: { error?: string } } })?.response?.data
                            ?.error || 'Не удалось создать Excel-таблицу';
                    console.error('Ошибка при создании:', err);
                    return message;
                },
            });
        };
    }, []);

    const handleClickCreateExcelWithCurrentDateHistory = useCallback((positions: Positions) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();

            const inputDateStr = prompt(
                'Введите дату начала вывода истории (в формате ДД.ММ.ГГГГ):',
                'ДД.ММ.ГГГГ'
            );

            if (inputDateStr === null) {
                return;
            }

            const targetDate = parseCustomDate(inputDateStr);
            if (!targetDate) {
                toast.error(
                    'Введена некорректная дата. Используйте формат ДД.ММ.ГГГГ (например, 22.11.2024).'
                );
                return;
            }

            const allPositionsHistoryInfo = buildPositionsHistoryExcelData(positions);

            const exportPromise = apiClient
                .post('/post/createFilteredExcelListWithHistoryInfo', {
                    data: allPositionsHistoryInfo,
                    startingDate: inputDateStr,
                })
                .then((response) => {
                    console.log('Файл создан:', response.data);
                    return response.data;
                });

            toast.promise(exportPromise, {
                loading: 'Создание Excel-таблицы с историей...',
                success: 'Таблица с историей создана',
                error: (err: unknown) => {
                    const message =
                        (err as { response?: { data?: { error?: string } } })?.response?.data
                            ?.error || 'Не удалось создать Excel-таблицу с историей';
                    console.error('Ошибка при создании:', err);
                    return message;
                },
            });
        };
    }, []);

    const handleClickCreateExcelForInventory = useCallback((positions: Positions) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();

            if (!confirm('Создать excel таблицу для инвентаризации с отфильтрованными позициями/адресами?')) {
                return;
            }

            const allInfoForInventory = buildInventoryExcelData(positions, searchAddressesList);

            const exportPromise = apiClient
                .post('/post/createExcelWithAllList', {
                    data: allInfoForInventory,
                })
                .then((response) => {
                    console.log('Файл создан:', response.data);
                    return response.data;
                });

            toast.promise(exportPromise, {
                loading: 'Создание таблицы для инвентаризации...',
                success: 'Таблица для инвентаризации создана',
                error: (err: unknown) => {
                    const message =
                        (err as { response?: { data?: { error?: string } } })?.response?.data
                            ?.error || 'Не удалось создать таблицу для инвентаризации';
                    console.error('Ошибка при создании:', err);
                    return message;
                },
            });
        };
    }, [searchAddressesList]);

    const handleClickAddPositionToExcelList = useCallback((position: Position) => {
        return (event: SyntheticEvent) => {
            event.preventDefault();

            if (confirm('Добавить позицию в список для таблицы excel?')) {
                setSelectedPositions(prev => [...prev, position]);
            }
        };
    }, []);


    type historyInfoForChangeTypes = {
        historyId: PositionHistory["id"];
        elementKey: "dateOfChange" | "countOfChange" | "client";
        positionName: Position["positionName"];
        elementValue: string | number;
        historyDate: string;
    }

    type HistoryFieldConfig = {
        promptMessage: (positionName: string) => string;
        formatChangedLog: (
            elementValue: string | number,
            positionName: string,
            newElementValue: string,
            historyDate: string
        ) => string;
        formatUnchangedLog: (
            elementValue: string | number,
            positionName: string
        ) => string;
    };

    const historyFieldConfigs: Record<string, HistoryFieldConfig> = {
        dateOfChange: {
            promptMessage: (positionName) =>
                `Введите новую дату изменения количества позиции "${positionName}"`,
            formatChangedLog: (elementValue, positionName, newElementValue) =>
                `Изменена дата "${elementValue}" в истории позиции "${positionName}" на "${newElementValue}"`,
            formatUnchangedLog: (elementValue, positionName) =>
                `Дата "${elementValue}" позиции "${positionName}" не изменена`,
        },
        countOfChange: {
            promptMessage: (positionName) =>
                `Введите изменение количества позиции "${positionName}" (Например: +150, -300 или +10)`,
            formatChangedLog: (elementValue, positionName, newElementValue, historyDate) =>
                `Изменено количество "${elementValue}" в истории позиции "${positionName}" (${historyDate}) на "${newElementValue}"`,
            formatUnchangedLog: (elementValue, positionName) =>
                `Количество "${elementValue}" позиции "${positionName}" не изменено`,
        },
        client: {
            promptMessage: (positionName) =>
                `Введите нового клиента позиции "${positionName}"`,
            formatChangedLog: (elementValue, positionName, newElementValue, historyDate) =>
                `Изменен клиент "${elementValue}" в истории позиции "${positionName}" (${historyDate}) на "${newElementValue}"`,
            formatUnchangedLog: (elementValue, positionName) =>
                `Клиент "${elementValue}" позиции "${positionName}" не изменен`,
        },
    };

    const handleClickChangeHistoryElementInfo = useCallback(
        (historyInfo: historyInfoForChangeTypes, event: SyntheticEvent) => {
            event.preventDefault();

            const {
                historyId,
                elementValue,
                positionName: elementPositionName,
                elementKey,
                historyDate,
            } = historyInfo;

            const fieldConfig = historyFieldConfigs[elementKey];
            if (!fieldConfig) {
                return;
            }

            const newElementValue = prompt(fieldConfig.promptMessage(elementPositionName));

            if (!newElementValue) {
                console.log(
                    fieldConfig.formatUnchangedLog(elementValue, elementPositionName)
                );
                return;
            }

            const updatePromise = dispatch(
                updateHistoryEntry({
                    historyId,
                    positionKey: elementKey,
                    newPositionValue: newElementValue,
                })
            )
                .unwrap()
                .then((result) => {
                    console.log('Данные обновлены:', result);
                    console.log(
                        fieldConfig.formatChangedLog(
                            elementValue,
                            elementPositionName,
                            newElementValue,
                            historyDate
                        )
                    );
                    return result;
                });

            toast.promise(updatePromise, {
                loading: 'Обновление записи истории...',
                success: 'Запись истории обновлена',
                error: (err: unknown) => {
                    const message = typeof err === 'string' ? err : 'Не удалось обновить историю';
                    console.error('Ошибка обновления:', err);
                    return message;
                },
            });
        },
        [dispatch]
    );

    type handleClickChangeElementInfoTypes = {
        positionId: Position["id"];
        elementKey: string;
        positionName: Position["positionName"];
        elementValue: string | number;
    }

    const handleClickChangeElementInfo = useCallback(async (positionInfo: handleClickChangeElementInfoTypes, event: SyntheticEvent) => {
        event.preventDefault();

        const { positionId, elementKey, positionName, elementValue } = positionInfo;

        if (elementKey === "positionAmount") {
            alert('Количество изменяется через "историю"');
            return;
        }

        const promptTexts: Record<string, string> = {
            positionName: `Введите новое название позиции "${positionName}"`,
            sticker: `Введите новую ссылку на наклейку позиции "${positionName}"`,
            stickerKamaz: `Введите новую ссылку на наклейку КАМАЗ позиции "${positionName}"`,
            positionComment: `Введите новый комментарий позиции "${positionName}"`,
            positionWeight: `Введите новый вес позиции "${positionName}"`
        };

        const newElementValue = prompt(promptTexts[elementKey]);

        if (newElementValue && newElementValue !== elementValue) {
            try {
                await dispatch(updatePositionMainInfoThunk({
                    id: positionId,
                    positionKey: elementKey,
                    newPositionValue: newElementValue
                })).unwrap();
                toast.success(`Изменено поле позиции "${positionName}" с "${elementValue}" на "${newElementValue}"`);
                console.log(`Изменено поле "${elementKey}" позиции "${positionName}" на "${newElementValue}"`);
            } catch (errorMessage: unknown) {
                toast.error(
                    typeof errorMessage === 'string'
                        ? errorMessage
                        : 'Не удалось обновить данные позиции'
                );
            }
        } else {
            console.log(`Изменение поля "${elementKey}" отменено или значение не изменилось`);
        }
    }, [dispatch]);

    const excelTargetPositions = showSelectExcelButton ? selectedPositions : filteredPositions;

    return (
        <>
            <div className="searchBlock">
                <div className="searchByNameInput">
                    <label className="searchByNameInput_Title" htmlFor="searchByNameInput_input">Поиск позиции по названию:</label>
                    <input className="searchByNameInput_input" id="searchByNameInput_input" onChange={handleClickSearchByName} />
                </div>
                <div className="searchByPalletInput">
                    <label className="searchByPalletInput_Title" htmlFor="searchByPalletInput_input">Поиск позиции по паллету:</label>
                    <input className="searchByPalletInput_input" id="searchByPalletInput_input" onChange={handleClickSearchByPallet} />
                </div>
            </div>
            <h1 className="positionListTitle">Список позиций</h1>

            <div className="excelButtonsRow">
                <button className="button" type="button" onClick={handleClickCreateExcelForInventory(excelTargetPositions)}>Создать excel файл<br />для инвентаризации</button>
                <CreateFilteredExcelList filteredPositions={excelTargetPositions} />
                <button className="button" type="button" onClick={handleClickCreateExcelWithMainInfo(excelTargetPositions)}>Создать excel файл<br />с основной информацией</button>
                <button className="button" type="button" onClick={handleClickCreateExcelWithCurrentDateHistory(excelTargetPositions)}>Создать excel файл<br />с историей от даты</button>
            </div>

            <ol className="positionList">
                <div className="loading-block">
                    {loading && <p className="loading-text">Загрузка данных...</p>}

                    {error && (
                        <div className="error-block">
                            <p className="error-text" style={{ color: 'red' }}>Ошибка: {error}</p>
                            <button type="button" className="button" onClick={updatePositions}>Повторить</button>
                        </div>
                    )}
                </div>

                {filteredPositions.map((position) => {

                    const isDeletingThisPosition = deletingPositionIds.some(
                        (id) => String(id) === String(position.id));

                    const isAddingHistoryToThisPosition = addingHistoryToPositionIds.some(
                        (id) => String(id) === String(position.id)
                    );

                    return (
                        <div id={`position-${position.id}`} className="currentPosition" key={position.id}>
                            <div className="positionNameBlockMain">
                                <div className="positionNameBlock">
                                    <p className="positionName">{position.positionName}</p>
                                    <button className="currentPosition_element_button"
                                        onClick={(event) => handleClickChangeElementInfo({
                                            positionId: position.id,
                                            elementKey: "positionName",
                                            positionName: position.positionName,
                                            elementValue: position.positionName
                                        }, event)}>
                                    </button>
                                </div>
                                <div className="positionNameBlock">

                                    <p className="positionAmount">Общее количество: {position.positionAmount}</p>

                                    <button className="currentPosition_element_button"
                                        onClick={(event) => handleClickChangeElementInfo({
                                            positionId: position.id,
                                            elementKey: "positionAmount",
                                            positionName: position.positionName,
                                            elementValue: position.positionAmount
                                        }, event)}>
                                    </button>
                                </div>
                                <div className="positionNameBlock">
                                    <p className="positionWeight">Вес: {position.positionWeight}</p>

                                    <button className="currentPosition_element_button"
                                        onClick={(event) => handleClickChangeElementInfo({
                                            positionId: position.id,
                                            elementKey: "positionWeight",
                                            positionName: position.positionName,
                                            elementValue: position.positionWeight
                                        }, event)}>
                                    </button>
                                </div>
                                <div className="positionNameBlock">
                                    <p className="positionComment">Комментарий: {position.positionComment}</p>

                                    <button className="currentPosition_element_button"
                                        onClick={(event) => handleClickChangeElementInfo({
                                            positionId: position.id,
                                            elementKey: "positionComment",
                                            positionName: position.positionName,
                                            elementValue: position.positionComment
                                        }, event)}>
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    data-positionid={position.id}
                                    data-positionname={position.positionName}
                                    className="positionNameBlockMain_button"
                                    onClick={handleClickDeletePosition}
                                    disabled={isDeletingThisPosition}
                                    style={{
                                        opacity: isDeletingThisPosition ? 0.5 : 1,
                                        cursor: isDeletingThisPosition ? 'not-allowed' : 'pointer',
                                    }}
                                    title={isDeletingThisPosition ? 'Удаление позиции...' : `Удалить позицию ${position.positionName}`}
                                />
                            </div>
                            <div className="currentPosition_stickers">
                                <div className="currentPosition_sticker_block">
                                    <button type="button" className="button currentPosition_sticker_button" onClick={handleClickOpenSticker(position.sticker)}>Путь к наклейке</button>

                                    <button className="currentPosition_sticker_block_button currentPosition_element_button"
                                        onClick={(event) => handleClickChangeElementInfo({
                                            positionId: position.id,
                                            elementKey: "sticker",
                                            positionName: position.positionName,
                                            elementValue: position.sticker
                                        }, event)}>
                                    </button>
                                </div>
                                <div className="currentPosition_stickerKamaz_block">
                                    <button type="button" className="button currentPosition_stickerKamaz_button" onClick={handleClickOpenSticker(position.stickerKamaz)}>Путь к наклейке на КАМАЗ</button>

                                    <button className="currentPosition_stickerKamaz_block_button currentPosition_element_button"
                                        onClick={(event) => handleClickChangeElementInfo({
                                            positionId: position.id,
                                            elementKey: "stickerKamaz",
                                            positionName: position.positionName,
                                            elementValue: position.stickerKamaz
                                        }, event)}>
                                    </button>
                                </div>
                                <button className="button showHistory_button" type="button" onClick={handleClickShowHistory(position.id)}>История</button>
                                <button className="button addPallet_button" type="button" onClick={handleClickAddPallet} data-positionid={position.id}>Добавить паллет</button>
                            </div>

                            {+(visiblePositionHistoryId ?? '') === +position.id && (
                                <div className="positionHistoryList">

                                    {position.positionHistory.map((history) => {
                                        const isDeletingThisHistory = deletingHistoryIds.some(
                                            (id) => String(id) === String(history.id)
                                        );

                                        return (
                                            <div id={`history-${history.id}`} className="currentPositionHistoryList" key={history.id}>
                                                <div className="currentPositionHistoryElement">
                                                    <div className="currentPositionHistoryElement_info positionHistoryDate">Дата: {history.dateOfChange}</div>
                                                    <button className="currentPosition_element_button"
                                                        onClick={(event) => handleClickChangeHistoryElementInfo({
                                                            historyId: history.id,
                                                            elementKey: "dateOfChange",
                                                            positionName: position.positionName,
                                                            elementValue: history.dateOfChange,
                                                            historyDate: history.dateOfChange
                                                        }, event)}>
                                                    </button>
                                                </div>
                                                <div className="currentPositionHistoryElement">
                                                    <div className="currentPositionHistoryElement_info positionHistoryCount">Количество: {history.countOfChange}</div>
                                                    <button className="currentPosition_element_button"
                                                        onClick={(event) => handleClickChangeHistoryElementInfo({
                                                            historyId: history.id,
                                                            elementKey: "countOfChange",
                                                            positionName: position.positionName,
                                                            elementValue: history.countOfChange,
                                                            historyDate: history.dateOfChange
                                                        }, event)}>
                                                    </button>
                                                </div>
                                                <div className="currentPositionHistoryElement">
                                                    <div className="currentPositionHistoryElement_info positionHistoryClient">Клиент: {history.client}</div>
                                                    <button className="currentPosition_element_button"
                                                        onClick={(event) => handleClickChangeHistoryElementInfo({
                                                            historyId: history.id,
                                                            elementKey: "client",
                                                            positionName: position.positionName,
                                                            elementValue: history.client,
                                                            historyDate: history.dateOfChange
                                                        }, event)}>
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="positionNameBlockMain_button currentPosition_block_element_button"
                                                    onClick={handleClickDeleteHistory}
                                                    data-positionname={position.positionName}
                                                    data-historyid={history.id}
                                                    disabled={isDeletingThisHistory}
                                                    style={{
                                                        opacity: isDeletingThisHistory ? 0.5 : 1,
                                                        cursor: isDeletingThisHistory ? 'not-allowed' : 'pointer',
                                                    }}
                                                    title={isDeletingThisHistory ? 'Удаление...' : 'Удалить запись истории'}
                                                ></button>
                                            </div>
                                        );
                                    })}
                                    <button
                                        className="button addHistory_button"
                                        type="button"
                                        onClick={handleClickAddPositionHistory}
                                        data-positionid={position.id}
                                        disabled={isAddingHistoryToThisPosition}
                                        style={{
                                            opacity: isAddingHistoryToThisPosition ? 0.5 : 1,
                                            cursor: isAddingHistoryToThisPosition ? 'not-allowed' : 'pointer',
                                        }}
                                        title={isAddingHistoryToThisPosition ? 'Добавление истории...' : ''}
                                    >
                                        Добавить историю
                                    </button>
                                </div>
                            )}
                            {showSelectExcelButton && (
                                <div className="showSelectExcelButtonElement">
                                    <button className="button showSelectExcelButton_button" type="button" onClick={handleClickAddPositionToExcelList(position)}>Добавить позицию в список</button>
                                </div>
                            )}
                            <ShowAddresses positionAddresses={position.addresses} position={position} />
                        </div>
                    )
                })}
            </ol >

            <button className="button buttonShowSelectExcelButton" onClick={() => setShowSelectExcelButton(true)}>Начать список позиций для таблицы excel (для комплектации и прочего)</button>

            <GetSelectedPositions selectedPositions={selectedPositions} setSelectedPositions={setSelectedPositions} />
        </>
    )
}

export default GetPositions