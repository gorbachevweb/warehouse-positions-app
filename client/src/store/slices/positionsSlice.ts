import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import type { Address, Position, PositionHistory, Positions } from "@my-app/shared/types/position.types";
import { apiClient } from '@/api/apiClient';
import type { PositionCreate } from '@/types';

interface PositionsState {
    list: Positions;
    loading: boolean;
    error: string | null;

    previousAddressValues: Record<string, unknown>;
    pendingPositionUpdates: PendingPositionUpdate[];
    deletingAddressIds: Array<string | number>;
    deletingPositionIds: Array<string | number>;
    deletingHistoryIds: Array<number | string>;
    addingHistoryToPositionIds: Array<string | number>;
}

const initialState: PositionsState = {
    list: [],
    loading: false,
    error: null,

    previousAddressValues: {},
    pendingPositionUpdates: [],
    deletingAddressIds: [],
    deletingPositionIds: [],
    deletingHistoryIds: [],
    addingHistoryToPositionIds: [],
};

export const addPosition = createAsyncThunk<
    Position,
    PositionCreate,
    { rejectValue: string }
>('positions/addPosition', async (finalCopyFormsData, { rejectWithValue }) => {
    try {
        const response = await apiClient.post<{ data: Position }>('/post/addPosition', {
            finalCopyFormsData,
        });
        return response.data.data;
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const serverError = (error.response?.data as { error?: string } | undefined)?.error;
            return rejectWithValue(serverError || error.message || 'Не удалось добавить позицию');
        }
        return rejectWithValue('Не удалось добавить позицию');
    }
});

type AddAddressResponse = {
    success: boolean;
    positionId: number;
    address: Address;
};

type AddAddressPayload = {
    positionId: number;
    address: Address;
};

export const addPalletAddress = createAsyncThunk<
    AddAddressPayload,
    string | number,
    { rejectValue: string }
>('positions/addPalletAddress', async (positionId, { rejectWithValue }) => {
    try {
        const response = await apiClient.patch<AddAddressResponse>('/patch/addAddress', {
            positionId,
        });
        return {
            positionId: response.data.positionId,
            address: response.data.address,
        };
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const serverError = (error.response?.data as { error?: string } | undefined)?.error;
            return rejectWithValue(serverError || error.message || 'Не удалось добавить палет');
        }
        return rejectWithValue('Не удалось добавить палет');
    }
});

export const fetchPositionsThunk = createAsyncThunk<Positions>(
    'positions/getAll',
    async () => {
        const response = await apiClient.get('/get');
        return response.data;
    }
);

export const deletePositionThunk = createAsyncThunk<
    string | number,
    string | number,
    { rejectValue: string }
>(
    'positions/delete',
    async (positionId, { rejectWithValue }) => {
        try {
            await apiClient.patch('/patch/deletePosition', {
                positionId,
            });
            return positionId;
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                return rejectWithValue(
                    error.response?.data?.error ||
                    error.response?.data?.message ||
                    'Ошибка при удалении позиции'
                );
            }
            return rejectWithValue('Неизвестная ошибка при удалении позиции');
        }
    }
);

export const deleteAddressThunk = createAsyncThunk<
    { addressId: number | string; positionId: number | string },
    { addressId: number | string; positionId: number | string },
    { rejectValue: string }
>(
    'positions/deleteAddress',
    async ({ addressId, positionId }, { rejectWithValue }) => {
        try {
            await apiClient.patch('/patch/deletePositionAddress', { addressId });
            return { addressId, positionId };
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                return rejectWithValue(
                    error.response?.data?.error ||
                    error.response?.data?.message ||
                    'Не удалось удалить адрес'
                );
            }
            return rejectWithValue('Неизвестная ошибка при удалении адреса');
        }
    }
);

type UpdateHistoryArg = {
    historyId: number | string;
    positionKey: 'dateOfChange' | 'countOfChange' | 'client';
    newPositionValue: string;
};

type UpdateHistoryResponse = {
    success: boolean;
    positionId: number;
    history: PositionHistory;
    newTotal?: number | string;
};

export const updateHistoryEntry = createAsyncThunk<
    UpdateHistoryResponse,
    UpdateHistoryArg,
    { rejectValue: string }
>('positions/updateHistoryEntry', async (payload, { rejectWithValue }) => {
    try {
        const response = await apiClient.patch<UpdateHistoryResponse>(
            '/patch/historyChange',
            payload
        );
        return response.data;
    } catch (error) {
        if (axios.isAxiosError(error)) {
            const serverError = (error.response?.data as { error?: string } | undefined)?.error;
            return rejectWithValue(serverError || error.message || 'Не удалось обновить историю');
        }
        return rejectWithValue('Не удалось обновить историю');
    }
});

interface DeleteHistoryResponse {
    success: boolean;
    positionId: number;
    newTotal: number | string;
}

export const deletePositionHistoryThunk = createAsyncThunk<
    DeleteHistoryResponse,
    number | string,
    { rejectValue: string }
>(
    'positions/deleteHistory',
    async (historyId, { rejectWithValue }) => {
        try {
            const response = await apiClient.patch<DeleteHistoryResponse>(
                '/patch/deletePositionHistory',
                { historyId }
            );
            return response.data;
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                return rejectWithValue(
                    error.response?.data?.error ||
                    error.response?.data?.message ||
                    'Не удалось удалить запись истории'
                );
            }
            return rejectWithValue('Неизвестная ошибка при удалении записи истории');
        }
    }
);

interface AddHistoryResponse {
    success: boolean;
    positionId: number | string;
    history: PositionHistory;
}

export const addPositionHistoryThunk = createAsyncThunk<
    AddHistoryResponse,
    string | number,
    { rejectValue: string }
>(
    'positions/addHistory',
    async (positionId, { rejectWithValue }) => {
        try {
            const response = await apiClient.patch<AddHistoryResponse>(
                '/patch/addPositionHistory',
                { positionId }
            );
            return response.data;
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                return rejectWithValue(
                    error.response?.data?.error ||
                    error.response?.data?.message ||
                    'Ошибка при добавлении истории'
                );
            }
            return rejectWithValue('Неизвестная ошибка при добавлении истории');
        }
    }
);

interface PendingPositionUpdate {
    requestId: string;
    positionId: string | number;
    positionKey: string;
    prevValue: unknown;
    nextValue: string | number;
}

interface UpdatePositionMainInfoPayload {
    id: string | number;
    positionKey: string;
    newPositionValue: string | number;
}

const positionFieldQueues = new Map<string, Promise<unknown>>();

export const updatePositionMainInfoThunk = createAsyncThunk<
    UpdatePositionMainInfoPayload,
    UpdatePositionMainInfoPayload,
    { rejectValue: string }
>(
    'positions/updateMainInfo',
    async (payload, { rejectWithValue }) => {
        const fieldKey = `${payload.id}:${payload.positionKey}`;

        const previousTask = positionFieldQueues.get(fieldKey) ?? Promise.resolve();

        const currentTask = previousTask
            .catch(() => { })
            .then(() => apiClient.patch('/patch/positionMainInfo', payload));

        positionFieldQueues.set(fieldKey, currentTask);

        try {
            await currentTask;
            return payload;
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                return rejectWithValue(
                    error.response?.data?.error ||
                    error.response?.data?.message ||
                    'Не удалось обновить данные позиции'
                );
            }
            return rejectWithValue('Неизвестная ошибка при обновлении позиции');
        } finally {
            if (positionFieldQueues.get(fieldKey) === currentTask) {
                positionFieldQueues.delete(fieldKey);
            }
        }
    }
);

interface UpdateAddressInfoPayload {
    positionId: string | number;
    elementId: string | number;
    positionKey: string;
    newAddressValue: string | number;
}

export const updateAddressInfoThunk = createAsyncThunk<
    UpdateAddressInfoPayload,
    UpdateAddressInfoPayload,
    { rejectValue: string }
>(
    'addresses/updateAddressInfo',
    async (payload, { rejectWithValue }) => {
        try {
            await apiClient.patch('/patch/addressesInfo', payload);
            return payload;
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                return rejectWithValue(
                    error.response?.data?.error ||
                    error.response?.data?.message ||
                    'Не удалось обновить данные адреса'
                );
            }
            return rejectWithValue('Неизвестная ошибка при обновлении адреса');
        }
    }
);

const positionsSlice = createSlice({
    name: 'positions',
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder

            .addCase(addPosition.fulfilled, (state, action) => {
                state.list.push(action.payload);
            })


            .addCase(addPalletAddress.fulfilled, (state, action) => {
                const targetPosition = state.list.find((position) => position.id === action.payload.positionId);
                if (targetPosition) {
                    targetPosition.addresses.push(action.payload.address);
                }
            })


            .addCase(fetchPositionsThunk.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchPositionsThunk.fulfilled, (state, action) => {
                state.loading = false;
                state.list = action.payload;
            })
            .addCase(fetchPositionsThunk.rejected, (state, action) => {
                state.loading = false;
                state.error = action.error.message ?? 'Не удалось загрузить позиции';
            })


            .addCase(deletePositionThunk.pending, (state, action) => {
                const positionId = action.meta.arg;
                const exists = state.deletingPositionIds.some(
                    (id) => String(id) === String(positionId)
                );
                if (!exists) {
                    state.deletingPositionIds.push(positionId);
                }
                state.error = null;
            })
            .addCase(deletePositionThunk.fulfilled, (state, action) => {
                const deletedPositionId = action.payload;

                state.deletingPositionIds = state.deletingPositionIds.filter(
                    (id) => String(id) !== String(deletedPositionId)
                );
                state.list = state.list.filter(
                    (position) => String(position.id) !== String(deletedPositionId)
                );
            })
            .addCase(deletePositionThunk.rejected, (state, action) => {
                const failedPositionId = action.meta.arg;

                state.deletingPositionIds = state.deletingPositionIds.filter(
                    (id) => String(id) !== String(failedPositionId)
                );
                if (action.payload) {
                    state.error = action.payload;
                }
            })


            .addCase(updatePositionMainInfoThunk.pending, (state, action) => {
                const { id, positionKey, newPositionValue } = action.meta.arg;
                const { requestId } = action.meta;

                state.error = null;

                const position = state.list.find((pos) => String(pos.id) === String(id));
                if (position) {
                    const positionRecord = position as Position & Record<string, unknown>;
                    const prevValue = positionRecord[positionKey];

                    state.pendingPositionUpdates.push({
                        requestId,
                        positionId: id,
                        positionKey,
                        prevValue,
                        nextValue: newPositionValue,
                    });

                    positionRecord[positionKey] = newPositionValue;
                }
            })
            .addCase(updatePositionMainInfoThunk.fulfilled, (state, action) => {
                const { requestId } = action.meta;

                state.pendingPositionUpdates = state.pendingPositionUpdates.filter(
                    (item) => item.requestId !== requestId
                );
            })
            .addCase(updatePositionMainInfoThunk.rejected, (state, action) => {
                const { id, positionKey } = action.meta.arg;
                const { requestId } = action.meta;

                state.error = action.payload ?? action.error.message ?? 'Не удалось обновить данные позиции';

                const failedIndex = state.pendingPositionUpdates.findIndex(
                    (item) => item.requestId === requestId
                );

                if (failedIndex === -1) return;

                const failedUpdate = state.pendingPositionUpdates[failedIndex];

                if (!failedUpdate) return;

                state.pendingPositionUpdates.splice(failedIndex, 1);

                // Ищем все оставшиеся активные правки по этому же полю этой же позиции
                const remainingForField = state.pendingPositionUpdates.filter(
                    (item) =>
                        String(item.positionId) === String(id) &&
                        item.positionKey === positionKey
                );

                const position = state.list.find((pos) => String(pos.id) === String(id));
                if (!position) return;

                const positionRecord = position as Position & Record<string, unknown>;

                if (remainingForField.length > 0) {
                    const firstRemaining = remainingForField[0];
                    const latestUpdate = remainingForField[remainingForField.length - 1];

                    if (firstRemaining && latestUpdate) {
                        firstRemaining.prevValue = failedUpdate.prevValue;
                        positionRecord[positionKey] = latestUpdate.nextValue;
                    }
                } else {
                    positionRecord[positionKey] = failedUpdate.prevValue;
                }
            })


            .addCase(updateAddressInfoThunk.pending, (state, action) => {
                const { positionId, elementId, positionKey, newAddressValue } = action.meta.arg;
                const backupKey = `${positionId}:${elementId}:${positionKey}`;

                state.error = null;

                const position = state.list.find(pos => pos.id == positionId);
                if (position && position.addresses) {
                    const address = position.addresses.find(addr => addr.id == elementId);
                    if (address) {
                        const addressRecord = address as Record<string, unknown>;
                        state.previousAddressValues[backupKey] = addressRecord[positionKey];
                        addressRecord[positionKey] = newAddressValue;
                    }
                }
            })
            .addCase(updateAddressInfoThunk.fulfilled, (state, action) => {
                const { positionId, elementId, positionKey } = action.payload;
                const backupKey = `${positionId}:${elementId}:${positionKey}`;

                delete state.previousAddressValues[backupKey];
            })
            .addCase(updateAddressInfoThunk.rejected, (state, action) => {
                const { positionId, elementId, positionKey } = action.meta.arg;
                const backupKey = `${positionId}:${elementId}:${positionKey}`;

                state.error = action.payload ?? action.error.message ?? 'Не удалось обновить данные адреса';

                if (backupKey in state.previousAddressValues) {
                    const position = state.list.find(pos => pos.id == positionId);
                    if (position && position.addresses) {
                        const address = position.addresses.find(addr => addr.id == elementId);
                        if (address) {
                            (address as Record<string, unknown>)[positionKey] = state.previousAddressValues[backupKey];
                        }
                    }
                    delete state.previousAddressValues[backupKey];
                }
            })


            .addCase(deleteAddressThunk.pending, (state, action) => {
                const id = action.meta.arg.addressId; // если аргумент thunk'а — id (или возьми id из объекта аргумента)
                const exists = state.deletingAddressIds.some((item) => String(item) === String(id));
                if (!exists) {
                    state.deletingAddressIds.push(id);
                }
                state.error = null;
            })
            .addCase(deleteAddressThunk.fulfilled, (state, action) => {
                const { positionId, addressId } = action.payload;

                state.deletingAddressIds = state.deletingAddressIds.filter(
                    (item) => String(item) !== String(addressId)
                );

                const position = state.list.find((pos) => String(pos.id) === String(positionId));
                if (position && position.addresses) {
                    position.addresses = position.addresses.filter(
                        (address) => String(address.id) !== String(addressId)
                    );
                }
            })
            .addCase(deleteAddressThunk.rejected, (state, action) => {
                const failedId = action.meta.arg.addressId;
                state.deletingAddressIds = state.deletingAddressIds.filter(
                    (item) => String(item) !== String(failedId)
                );
                if (action.payload) {
                    state.error = action.payload;
                }
            })


            .addCase(updateHistoryEntry.fulfilled, (state, action) => {
                const { positionId, history, newTotal } = action.payload;
                const targetPosition = state.list.find((position) => position.id === positionId);
                if (!targetPosition) {
                    return;
                }

                const historyIndex = targetPosition.positionHistory.findIndex(
                    (entry) => entry.id === history.id
                );

                if (historyIndex !== -1) {
                    targetPosition.positionHistory[historyIndex] = history;
                }

                if (newTotal !== undefined) {
                    targetPosition.positionAmount = String(newTotal);
                }
            })


            .addCase(deletePositionHistoryThunk.pending, (state, action) => {
                const historyId = action.meta.arg;
                const exists = state.deletingHistoryIds.some(
                    (id) => String(id) === String(historyId)
                );
                if (!exists) {
                    state.deletingHistoryIds.push(historyId);
                }
                state.error = null;
            })
            .addCase(deletePositionHistoryThunk.fulfilled, (state, action) => {
                const historyId = action.meta.arg;
                const { positionId, newTotal } = action.payload;

                state.deletingHistoryIds = state.deletingHistoryIds.filter(
                    (id) => String(id) !== String(historyId)
                );

                const position = state.list.find((pos) => String(pos.id) === String(positionId));
                if (position) {
                    if (position.positionHistory) {
                        position.positionHistory = position.positionHistory.filter(
                            (item) => String(item.id) !== String(historyId)
                        );
                    }
                    position.positionAmount = newTotal;
                }
            })
            .addCase(deletePositionHistoryThunk.rejected, (state, action) => {
                const failedHistoryId = action.meta.arg;

                state.deletingHistoryIds = state.deletingHistoryIds.filter(
                    (id) => String(id) !== String(failedHistoryId)
                );
                if (action.payload) {
                    state.error = action.payload;
                }
            })


            .addCase(addPositionHistoryThunk.pending, (state, action) => {
                const positionId = action.meta.arg;
                const exists = state.addingHistoryToPositionIds.some(
                    (id) => String(id) === String(positionId)
                );
                if (!exists) {
                    state.addingHistoryToPositionIds.push(positionId);
                }
                state.error = null;
            })
            .addCase(addPositionHistoryThunk.fulfilled, (state, action) => {
                const { positionId, history } = action.payload;

                state.addingHistoryToPositionIds = state.addingHistoryToPositionIds.filter(
                    (id) => String(id) !== String(positionId)
                );

                const position = state.list.find((pos) => String(pos.id) === String(positionId));
                if (position) {
                    position.positionHistory.push(history);
                }
            })
            .addCase(addPositionHistoryThunk.rejected, (state, action) => {
                const failedPositionId = action.meta.arg;

                state.addingHistoryToPositionIds = state.addingHistoryToPositionIds.filter(
                    (id) => String(id) !== String(failedPositionId)
                );
                if (action.payload) {
                    state.error = action.payload;
                }
            })
    }
});

export default positionsSlice.reducer;