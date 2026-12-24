import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import GetPositions from './GetPositions';
import positionsReducer from '@/store/slices/positionsSlice';
import { apiClient } from '@/api/apiClient';

vi.mock('@/api/apiClient', () => ({
    apiClient: {
        get: vi.fn(),
        post: vi.fn(),
        patch: vi.fn(),
    },
}));

vi.mock('./ShowAddresses/ShowAddresses', () => ({ default: () => null }));
vi.mock('./CreateFilteredExcelList/CreateFilteredExcelList', () => ({ default: () => null }));
vi.mock('../GetSelectedPositions/GetSelectedPositions', () => ({ default: () => null }));

const mockedGet = vi.mocked(apiClient.get);

const createTestStore = () =>
    configureStore({
        reducer: { positions: positionsReducer },
    });

const samplePositions = [
    {
        id: 1,
        positionName: 'Болт М10-6gx40',
        positionAmount: 100,
        positionWeight: 0.05,
        positionComment: '',
        sticker: '',
        stickerKamaz: '',
        addresses: [],
        positionHistory: [],
    },
    {
        id: 2,
        positionName: 'Гайка М8',
        positionAmount: 50,
        positionWeight: 0.02,
        positionComment: '',
        sticker: '',
        stickerKamaz: '',
        addresses: [],
        positionHistory: [],
    },
];

describe('GetPositions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('показывает состояние загрузки', () => {
        mockedGet.mockReturnValue(new Promise(() => { }) as never);

        render(
            <Provider store={createTestStore()}>
                <GetPositions />
            </Provider>
        );

        expect(screen.getByText(/Загрузка данных/i)).toBeInTheDocument();
    });

    it('показывает ошибку при неудачной загрузке', async () => {
        mockedGet.mockRejectedValue(new Error('Сеть недоступна'));

        render(
            <Provider store={createTestStore()}>
                <GetPositions />
            </Provider>
        );

        expect(await screen.findByText(/Ошибка: Сеть недоступна/i)).toBeInTheDocument();
    });

    it('фильтрует позиции по названию', async () => {
        mockedGet.mockResolvedValue({ data: samplePositions } as never);

        render(
            <Provider store={createTestStore()}>
                <GetPositions />
            </Provider>
        );

        expect(await screen.findByText('Болт М10-6gx40')).toBeInTheDocument();
        expect(screen.getByText('Гайка М8')).toBeInTheDocument();

        const searchInput = screen.getByLabelText(/Поиск позиции по названию/i);
        fireEvent.change(searchInput, { target: { value: 'гайка' } });

        await waitFor(() => {
            expect(screen.queryByText('Болт М10-6gx40')).not.toBeInTheDocument();
        });
        expect(screen.getByText('Гайка М8')).toBeInTheDocument();
    });
});