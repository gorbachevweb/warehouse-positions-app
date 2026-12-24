import { describe, expect, it } from "vitest";
import reducer, {
    fetchPositionsThunk,
    deletePositionThunk,
} from "./positionsSlice";
import type { Positions } from "@my-app/shared/types/position.types";

describe("positionsSlice", () => {
    const samplePositions = [
        {
            id: 1,
            positionName: "Болт М10",
            positionAmount: 100,
            addresses: [],
            positionHistory: [],
        },
        {
            id: 2,
            positionName: "Гайка М8",
            positionAmount: 250,
            addresses: [],
            positionHistory: [],
        },
    ] as unknown as Positions;

    describe("fetchPositionsThunk", () => {
        it("ставит loading: true и сбрасывает error при pending", () => {
            const prevState = reducer(
                undefined,
                fetchPositionsThunk.rejected(new Error("Старая ошибка"), "req-0")
            );
            const state = reducer(prevState, fetchPositionsThunk.pending("req-1"));

            expect(state.loading).toBe(true);
            expect(state.error).toBeNull();
        });

        it("записывает список позиций и выключает loading при fulfilled", () => {
            const loadingState = reducer(undefined, fetchPositionsThunk.pending("req-1"));
            const state = reducer(
                loadingState,
                fetchPositionsThunk.fulfilled(samplePositions, "req-1")
            );

            expect(state.loading).toBe(false);
            expect(state.list).toEqual(samplePositions);
        });

        it("выключает loading и записывает ошибку при rejected", () => {
            const loadingState = reducer(undefined, fetchPositionsThunk.pending("req-1"));
            const state = reducer(
                loadingState,
                fetchPositionsThunk.rejected(new Error("Сеть недоступна"), "req-1")
            );

            expect(state.loading).toBe(false);
            expect(state.error).toBe("Сеть недоступна");
        });
    });

    describe("deletePositionThunk", () => {
        it("добавляет id в deletingPositionIds без дублей при pending", () => {
            const startState = {
                ...reducer(undefined, { type: "init" }),
                list: samplePositions,
            };

            const once = reducer(startState, deletePositionThunk.pending("req-1", 1));
            const twice = reducer(once, deletePositionThunk.pending("req-2", 1));

            expect(once.deletingPositionIds).toEqual([1]);
            expect(twice.deletingPositionIds).toEqual([1]);
            expect(twice.error).toBeNull();
        });

        it("удаляет позицию из list и убирает id из deletingPositionIds при fulfilled", () => {
            const pendingState = reducer(
                {
                    ...reducer(undefined, { type: "init" }),
                    list: samplePositions,
                },
                deletePositionThunk.pending("req-1", 1)
            );

            const state = reducer(
                pendingState,
                deletePositionThunk.fulfilled(1, "req-1", 1)
            );

            expect(state.deletingPositionIds).toEqual([]);
            expect(state.list.map((p) => p.id)).toEqual([2]);
        });

        it("убирает id из deletingPositionIds и пишет error при rejected", () => {
            const pendingState = reducer(
                {
                    ...reducer(undefined, { type: "init" }),
                    list: samplePositions,
                },
                deletePositionThunk.pending("req-1", 1)
            );

            const state = reducer(
                pendingState,
                deletePositionThunk.rejected(
                    new Error("fail"),
                    "req-1",
                    1,
                    "Не удалось удалить позицию"
                )
            );

            expect(state.deletingPositionIds).toEqual([]);
            expect(state.list).toHaveLength(2);
            expect(state.error).toBe("Не удалось удалить позицию");
        });
    });
});