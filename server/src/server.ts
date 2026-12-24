import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import ExcelJS from 'exceljs';
import { existsSync, mkdirSync, promises as fs } from 'fs';
import console from 'console';
import open from 'open';
import Database from 'better-sqlite3';
import type { Address, Position, PositionHistory } from "@my-app/shared/types/position.types";
import type { allPositionsInfoTypes } from './types/index.ts';

import path from 'node:path';

const PORT = Number(process.env['PORT']) || 3001;

const EXPORT_ROOT = path.resolve(process.cwd(), 'exports');
const EXPORT_INVENTORY_DIR = process.env['EXPORT_INVENTORY_DIR']
    ? path.resolve(process.env['EXPORT_INVENTORY_DIR'])
    : path.join(EXPORT_ROOT, 'inventory');
const EXPORT_SHIPMENTS_DIR = process.env['EXPORT_SHIPMENTS_DIR']
    ? path.resolve(process.env['EXPORT_SHIPMENTS_DIR'])
    : path.join(EXPORT_ROOT, 'shipments');

function formatAmount(value: string | number | null | undefined): string | number {
    if (value === null || value === undefined) return '';
    const raw = String(value).trim();
    if (!raw) return '';

    const kgMatch = /^(.*?)(\s*кг\.?)$/i.exec(raw);
    const numericPart = (kgMatch ? kgMatch[1]! : raw).replace(',', '.').trim();
    const suffix = kgMatch ? ' кг' : '';

    const num = Number(numericPart);
    if (Number.isFinite(num)) {
        const clean = Number.isInteger(num) ? num : parseFloat(num.toFixed(3));
        return suffix ? `${clean}${suffix}` : clean;
    }
    return raw;
}

function getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
}

const db = new Database('database.sqlite');

db.pragma('foreign_keys = ON');

db.prepare(`
    CREATE TABLE IF NOT EXISTS positions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        positionName TEXT NOT NULL,
        sticker TEXT,
        stickerKamaz TEXT,
        positionAmount TEXT, -- или INTEGER, если всегда числа, но по типу может быть и string
        positionComment TEXT,
        positionWeight TEXT
    )
`).run();

db.prepare(`
    CREATE TABLE IF NOT EXISTS addresses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        position_id INTEGER NOT NULL,
        pallet_addres TEXT,
        calculation_with_cartoons TEXT,
        position_count TEXT, -- по твоим типам может быть number | string
        condition TEXT,
        production_date TEXT,
        manufacturer TEXT,
        comment TEXT,
        FOREIGN KEY (position_id) REFERENCES positions(id) ON DELETE CASCADE
    )
`).run();

db.prepare(`
    CREATE TABLE IF NOT EXISTS position_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        position_id INTEGER NOT NULL,
        dateOfChange TEXT,
        countOfChange TEXT,
        client TEXT,
        FOREIGN KEY (position_id) REFERENCES positions(id) ON DELETE CASCADE
    )
`).run();

console.log("Реляционные таблицы под твои типы успешно созданы!");





// Оборачиваем всё в db.transaction, чтобы гарантировать целостность
const createNewPosition = db.transaction((positionData) => {

    // Шаг 1. Вставляем главную позицию
    const insertPosition = db.prepare(`
        INSERT INTO positions (positionName, sticker, stickerKamaz, positionAmount, positionComment, positionWeight)
        VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = insertPosition.run(
        positionData.positionName,
        positionData.sticker,
        positionData.stickerKamaz,
        positionData.positionAmount,
        positionData.positionComment,
        positionData.positionWeight
    );

    // Получаем настоящий ID только что созданной позиции (автоинкремент)
    const newPositionId = result.lastInsertRowid;

    // Шаг 2. Вставляем связанные адреса (если они переданны)
    if (positionData.addresses && positionData.addresses.length > 0) {
        const insertAddress = db.prepare(`
            INSERT INTO addresses (position_id, pallet_addres, calculation_with_cartoons, position_count, condition, production_date, manufacturer, comment)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const addr of positionData.addresses) {
            insertAddress.run(
                newPositionId,
                addr.pallet_addres,
                addr.calculation_with_cartoons,
                addr.position_count,
                addr.condition,
                addr.production_date,
                addr.manufacturer,
                addr.comment
            );
        }
    }

    // Шаг 3. Вставляем историю (если она есть)
    if (positionData.positionHistory && positionData.positionHistory.length > 0) {
        const insertHistory = db.prepare(`
            INSERT INTO position_history (position_id, dateOfChange, countOfChange, client)
            VALUES (?, ?, ?, ?)
        `);

        for (const hist of positionData.positionHistory) {
            insertHistory.run(
                newPositionId,
                hist.dateOfChange,
                hist.countOfChange,
                hist.client
            );
        }
    }

    return newPositionId;
});

type currentAddressInfo = {
    pallet_addres: Address["pallet_addres"];
    positionName: Position["positionName"];
    calculation_with_cartoons: Address["calculation_with_cartoons"];
    position_count: Address["position_count"];
    production_date: Address["production_date"];
}

function sortChangedPositionsByPalletAddress(positions: currentAddressInfo[]): currentAddressInfo[] {
    const standardPositions: currentAddressInfo[] = [];
    const otherPositions: currentAddressInfo[] = [];

    positions.forEach(obj => {
        const addr = obj.pallet_addres;
        const isStandard = /^[А-Яа-яЁёA-Za-z]\s*\d+$/.test(addr);

        if (isStandard) {
            standardPositions.push(obj);
        } else {
            otherPositions.push(obj);
        }
    });

    standardPositions.sort((a, b) => {
        const getLetterAndNumber = (address: string) => {
            const normalized = address.replace(/\s+/g, '');
            const letterArr = normalized.match(/[А-Яа-яЁёA-Za-z]/);
            const letter = letterArr != null ? letterArr[0] : '';
            const numberArr = normalized.match(/\d+/);
            const number = numberArr != null ? parseInt(numberArr[0]) : 0;

            return { letter, number };
        };

        const addrA = getLetterAndNumber(a.pallet_addres);
        const addrB = getLetterAndNumber(b.pallet_addres);

        if (addrA.letter < addrB.letter) return -1;
        if (addrA.letter > addrB.letter) return 1;

        return addrA.number - addrB.number;
    });

    return [...standardPositions, ...otherPositions];
}

function extractStringDateFromString(rawStr: string): string {
    if (!rawStr || typeof rawStr !== 'string') return '';

    const dateRegex = /\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/; // Например: 12.08.2022, 5.4.22, 31.12.2025

    const match = rawStr.match(dateRegex);

    if (match) {
        return match[0];
    }

    return '';
}

function parseCustomDate(dateStr: string): Date | null {
    const parts = dateStr.split('.');
    if (parts.length !== 3) return null;

    const [dayStr, monthStr, yearStr] = parts;
    if (!dayStr || !monthStr || !yearStr) return null;

    const day = parseInt(dayStr, 10);
    const month = parseInt(monthStr, 10) - 1;
    let year = parseInt(yearStr, 10);

    if (year < 100) {
        year += 2000;
    }

    const date = new Date(year, month, day);

    if (
        date.getFullYear() === year &&
        date.getMonth() === month &&
        date.getDate() === day
    ) {
        return date;
    }

    return null;
}

function calculateTotalChanges(allPositionHistory: PositionHistory[]): number | string {
    if (!Array.isArray(allPositionHistory)) {
        return 0;
    }

    let hasKg = false;

    let total = allPositionHistory.reduce((total, history) => {

        const change = String(history.countOfChange || '');

        if (change.includes('кг')) {
            hasKg = true;
        }

        const cleanChange = change
            .replace(/,/g, '.')
            .replace(/кг/g, '').trim();

        const number = cleanChange.startsWith('+')
            ? parseFloat(cleanChange.replace(/^\+/, ''))
            : parseFloat(cleanChange);

        return total + (isNaN(number) ? 0 : number);
    }, 0);

    total = parseFloat(total.toFixed(3));

    return hasKg ? `${formatAmount(total)} кг` : formatAmount(total);
}

function getUniqueExportPath(dir: string, baseName: string): string {
    mkdirSync(dir, { recursive: true });
    const ext = path.extname(baseName);
    const stem = baseName.slice(0, baseName.length - ext.length);
    let fileName = baseName;
    let counter = 1;
    while (existsSync(path.join(dir, fileName))) {
        counter += 1;
        fileName = `${stem}_${counter}${ext}`;
    }
    return path.join(dir, fileName);
}

const app = express();

app.use(cors());

app.use(express.json({ limit: '50mb' }));

app.get('/get', async (_req, res) => {
    try {
        const positions = db.prepare('SELECT * FROM positions').all();

        const fullPositions = positions.map((pos: any) => {
            const addresses = db.prepare('SELECT * FROM addresses WHERE position_id = ?').all(pos.id);
            const positionHistory = db.prepare('SELECT * FROM position_history WHERE position_id = ?').all(pos.id);

            return {
                ...pos,
                positionAmount: formatAmount(pos.positionAmount),
                addresses,
                positionHistory
            };
        });

        res.json(fullPositions);
    } catch (error) {
        console.error('Ошибка чтения из БД:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.post('/post/addPosition', async (req, res) => {
    try {
        const positionData: Position = req.body.finalCopyFormsData;

        if (!positionData) {
            return res.status(400).json({ error: 'Не переданы данные позиции' });
        }

        const newPositionId = createNewPosition({
            positionName: positionData.positionName || '',
            sticker: positionData.sticker || '',
            stickerKamaz: positionData.stickerKamaz || '',
            positionAmount: positionData.positionAmount || '',
            positionComment: positionData.positionComment || '',
            positionWeight: positionData.positionWeight || '',
            addresses: positionData.addresses || [],
            positionHistory: positionData.positionHistory || []
        });

        const createdPosition = db
            .prepare('SELECT * FROM positions WHERE id = ?')
            .get(newPositionId) as Omit<Position, "addresses" | "positionHistory"> | undefined;

        if (!createdPosition) {
            return res.status(500).json({ error: 'Не удалось прочитать созданную позицию из БД' });
        }

        const addresses = db
            .prepare('SELECT * FROM addresses WHERE position_id = ?')
            .all(newPositionId) as Address[];

        const positionHistory = db
            .prepare('SELECT * FROM position_history WHERE position_id = ?')
            .all(newPositionId) as PositionHistory[];

        const fullCreatedPosition: Position = {
            ...createdPosition,
            addresses,
            positionHistory
        };

        console.log('✅ Добавлена новая позиция в SQLite с ID:', newPositionId);

        return res.json({ data: fullCreatedPosition });
    } catch (error) {
        console.error('❌ Ошибка при добавлении позиции:', error);
        return res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.patch('/patch/deletePosition', async (req, res) => {
    try {
        const { positionId } = req.body;

        if (!positionId) {
            return res.status(400).json({ error: 'Не передан ID позиции для удаления' });
        }

        const result = db.prepare('DELETE FROM positions WHERE id = ?').run(positionId);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Позиция не найдена' });
        }

        console.log(`Удалена позиция из SQLite с ID: ${positionId}`);
        return res.json({ success: true });
    } catch (error) {
        console.error('Ошибка удаления позиции:', error);
        return res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.patch('/patch/deletePositionAddress', async (req, res) => {
    try {
        const { addressId } = req.body;

        if (!addressId) {
            return res.status(400).json({ error: 'Не передан ID адреса для удаления' });
        }

        const result = db.prepare('DELETE FROM addresses WHERE id = ?').run(addressId);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Адрес не найден' });
        }

        console.log(`Удалён адрес из SQLite с ID: ${addressId}`);
        return res.json({ success: true });
    } catch (error: any) {
        console.error('Ошибка удаления позиции:', error);
        return res.status(500).json({ error: error.message });
    }
});

app.patch('/patch/deletePositionHistory', async (req, res) => {
    try {
        const { historyId } = req.body;

        if (!historyId) {
            return res.status(400).json({ error: 'Не передан ID истории' });
        }

        const deleteHistoryTx = db.transaction((id: number) => {
            const historyRecord = db
                .prepare('SELECT position_id FROM position_history WHERE id = ?')
                .get(id) as { position_id: number } | undefined;

            if (!historyRecord) {
                throw new Error('История с таким ID не найдена');
            }

            const positionId = historyRecord.position_id;

            db.prepare('DELETE FROM position_history WHERE id = ?').run(id);

            const remainingHistory = db
                .prepare('SELECT * FROM position_history WHERE position_id = ?')
                .all(positionId) as any[];

            const newTotal = calculateTotalChanges(remainingHistory);

            db.prepare('UPDATE positions SET positionAmount = ? WHERE id = ?').run(newTotal, positionId);

            return { positionId, newTotal };
        });

        const result = deleteHistoryTx(historyId);

        return res.json({
            success: true,
            positionId: result.positionId,
            newTotal: result.newTotal
        });
    } catch (error: any) {
        console.error('Ошибка удаления истории:', error);

        if (error?.message?.includes('не найдена')) {
            return res.status(404).json({ error: error.message });
        }

        return res.status(500).json({ error: error?.message || 'Внутренняя ошибка сервера' });
    }
});

app.patch('/patch/addPositionHistory', async (req, res) => {
    try {
        const { positionId } = req.body;

        if (!positionId) {
            return res.status(400).json({ error: 'Не передан ID позиции для добавления истории' });
        }

        const position = db.prepare('SELECT id FROM positions WHERE id = ?').get(positionId) as { id: number } | undefined;

        if (!position) {
            return res.status(404).json({ error: 'Позиция не найдена' });
        }

        const insertResult = db.prepare(`
            INSERT INTO position_history (position_id, dateOfChange, countOfChange, client)
            VALUES (?, ?, ?, ?)
        `).run(positionId, '', '', '');

        const createdHistory = db
            .prepare('SELECT * FROM position_history WHERE id = ?')
            .get(insertResult.lastInsertRowid);

        console.log(`Добавлена пустая история в SQLite с ID: ${insertResult.lastInsertRowid} для позиции ${positionId}`);
        return res.json({
            success: true,
            positionId: Number(positionId),
            history: createdHistory
        });
    } catch (error: any) {
        console.error('Ошибка добавления истории:', error);
        return res.status(500).json({ error: error?.message || 'Внутренняя ошибка сервера' });
    }
});

app.patch('/patch/addAddress', async (req, res) => {
    try {
        const { positionId } = req.body;

        if (!positionId) {
            return res.status(400).json({ error: 'Не передан ID позиции' });
        }

        const position = db
            .prepare('SELECT id FROM positions WHERE id = ?')
            .get(positionId) as { id: number } | undefined;

        if (!position) {
            return res.status(404).json({ error: 'Позиция не найдена в базе данных' });
        }

        const insertResult = db.prepare(`
            INSERT INTO addresses (
                position_id,
                pallet_addres,
                calculation_with_cartoons,
                position_count,
                condition,
                production_date,
                manufacturer,
                comment
            )
            VALUES (?, '', '', '', '', '', '', '')
        `).run(positionId);

        const createdAddress = db
            .prepare('SELECT * FROM addresses WHERE id = ?')
            .get(insertResult.lastInsertRowid) as Address;

        return res.json({
            success: true,
            positionId: Number(positionId),
            address: createdAddress,
        });
    } catch (error) {
        console.error('Ошибка добавления адреса:', error);
        return res.status(500).json({ error: getErrorMessage(error) });
    }
});

const ALLOWED_POSITION_COLUMNS = new Set([
    'positionName',
    'sticker',
    'stickerKamaz',
    'positionComment',
    'positionWeight'
]);

app.patch('/patch/positionMainInfo', async (req, res) => {
    try {
        const { id, positionKey, newPositionValue } = req.body;

        if (!id) {
            return res.status(400).json({ error: 'Не передан ID позиции' });
        }

        if (!positionKey || !ALLOWED_POSITION_COLUMNS.has(positionKey)) {
            return res.status(400).json({ error: 'Недопустимое поле позиции для обновления' });
        }

        if (newPositionValue === undefined || newPositionValue === null) {
            return res.status(400).json({ error: 'В новом значении: undefined или null' });
        }

        const normalizedValue = String(newPositionValue);

        const sql = `UPDATE positions SET ${positionKey} = ? WHERE id = ?`;
        const result = db.prepare(sql).run(normalizedValue, id);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Позиция не найдена' });
        }

        console.log(`Обновлена позиция с id = ${id}: поле "${positionKey}" -> "${normalizedValue}"`);
        return res.json({ success: true });
    } catch (error: any) {
        console.error('Ошибка обновления данных позиции:', error);
        return res.status(500).json({ error: error?.message || 'Внутренняя ошибка сервера' });
    }
});

const ALLOWED_ADDRESS_COLUMNS = new Set([
    'pallet_addres',
    'calculation_with_cartoons',
    'position_count',
    'condition',
    'production_date',
    'manufacturer',
    'comment'
]);

app.patch('/patch/addressesInfo', async (req, res) => {
    try {
        const { elementId, positionKey, newAddressValue } = req.body;

        if (!elementId) {
            return res.status(400).json({ error: 'Не передан ID адреса' });
        }

        if (!positionKey || !ALLOWED_ADDRESS_COLUMNS.has(positionKey)) {
            return res.status(400).json({ error: 'Недопустимое поле адреса для обновления' });
        }

        if (newAddressValue === undefined || newAddressValue === null) {
            return res.status(400).json({ error: 'Не передано новое значение' });
        }

        const normalizedValue = String(newAddressValue);

        const sql = `UPDATE addresses SET ${positionKey} = ? WHERE id = ?`;
        const result = db.prepare(sql).run(normalizedValue, elementId);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Адрес не найден' });
        }

        console.log(`Обновлён паллет с id = ${elementId}: поле "${positionKey}" -> "${normalizedValue}"`);
        return res.json({ success: true });
    } catch (error: any) {
        console.error('Ошибка обновления данных адреса:', error);
        return res.status(500).json({ error: error.message });
    }
});

app.patch('/patch/historyChange', async (req, res) => {
    try {
        const { historyId, positionKey, newPositionValue } = req.body;

        if (!historyId) {
            return res.status(400).json({ error: 'Не передан ID записи истории' });
        }

        const ALLOWED_HISTORY_COLUMNS = new Set([
            'dateOfChange',
            'countOfChange',
            'client',
        ]);

        if (!positionKey || !ALLOWED_HISTORY_COLUMNS.has(positionKey)) {
            return res.status(400).json({ error: 'Недопустимое поле истории для обновления' });
        }

        if (newPositionValue === undefined || newPositionValue === null) {
            return res.status(400).json({ error: 'Не передано новое значение' });
        }

        const normalizedValue = String(newPositionValue);

        const updateHistoryTx = db.transaction(() => {
            const existing = db
                .prepare('SELECT id, position_id FROM position_history WHERE id = ?')
                .get(historyId) as { id: number; position_id: number } | undefined;

            if (!existing) {
                return null;
            }

            const sql = `UPDATE position_history SET ${positionKey} = ? WHERE id = ?`;
            db.prepare(sql).run(normalizedValue, historyId);

            let newTotal: number | string | undefined;

            if (positionKey === 'countOfChange') {
                const remainingHistory = db
                    .prepare('SELECT * FROM position_history WHERE position_id = ?')
                    .all(existing.position_id) as PositionHistory[];

                newTotal = calculateTotalChanges(remainingHistory);
                db.prepare('UPDATE positions SET positionAmount = ? WHERE id = ?')
                    .run(newTotal, existing.position_id);
            }

            const updatedHistory = db
                .prepare('SELECT * FROM position_history WHERE id = ?')
                .get(historyId) as PositionHistory;

            return {
                positionId: existing.position_id,
                history: updatedHistory,
                newTotal,
            };
        });

        const result = updateHistoryTx();

        if (!result) {
            return res.status(404).json({ error: 'Запись истории не найдена' });
        }

        return res.json({
            success: true,
            positionId: result.positionId,
            history: result.history,
            newTotal: result.newTotal,
        });
    } catch (error) {
        console.error('Ошибка обновления записи истории:', error);
        return res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.post('/post/createExcelWithAllList', async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Инвентаризация');

        worksheet.columns = [
            { header: 'Адрес', key: 'pallet_addres', width: 15 },
            { header: 'Наименование', key: 'positionName', width: 40 },
            { header: 'Расчет по коробкам', key: 'calculation_with_cartoons', width: 30 },
            { header: 'Кол-во', key: 'position_count', width: 25 },
            { header: 'Дата прихода', key: 'production_date', width: 20 }
        ];

        worksheet.addRows(sortChangedPositionsByPalletAddress(req.body.data));

        // Стилизация заголовков строка 1
        const headerRow = worksheet.getRow(1);

        headerRow.font = {
            name: 'Arial',
            size: 16,
            bold: true,
            italic: false,
            color: { argb: 'FF000000' }
        };

        // Выравнивание по центру
        headerRow.alignment = {
            vertical: 'middle',
            horizontal: 'center',
            wrapText: true
        };

        headerRow.height = 40;

        // Толстые внешние границы для всей таблицы
        const lastCol = worksheet.columnCount;
        const lastRow = worksheet.rowCount;

        for (let row = 1; row <= lastRow; row++) {
            for (let col = 1; col <= lastCol; col++) {
                const cell = worksheet.getCell(row, col);

                cell.border = {
                    top: { style: 'thin', color: { argb: 'FF000000' } },
                    left: { style: 'thin', color: { argb: 'FF000000' } },
                    bottom: { style: 'thin', color: { argb: 'FF000000' } },
                    right: { style: 'thin', color: { argb: 'FF000000' } }
                };
            }
        }

        // Добавляем ТОЛСТЫЕ ВНЕШНИЕ ГРАНИЦЫ для всей таблицы
        // Верхняя граница (первая строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.top = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Нижняя граница (последняя строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(lastRow, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Левая граница (первая колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, 1);
            cell.border.left = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Правая граница (последняя колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, lastCol);
            cell.border.right = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Толстые границы дял строки 1

        // Верхняя граница первой строки (уже есть)
        // Нижняя граница первой строки - делаем толстой отдельно
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        const filePath = getUniqueExportPath(EXPORT_INVENTORY_DIR, 'Таблица для инвентаризации.xlsx');
        await workbook.xlsx.writeFile(filePath);
        console.log('Excel сохранён:', filePath);
        res.json({ success: true });

    } catch (error) {
        console.error('Ошибка создания Excel:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.post('/post/createExcelWithSelectedPositions', async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Комплектация');

        worksheet.columns = [
            { header: 'Наименование', key: 'positionName', width: 40 },
            { header: 'Ед. изм', key: 'unit', width: 5 },
            { header: 'Надо', key: '', width: 10 },
            { header: 'Кол-во', key: 'calculation_with_cartoons', width: 15 },
            { header: 'Дата прихода', key: 'production_date', width: 15 },
            { header: 'Адрес', key: 'pallet_addres', width: 10 },
            { header: 'Примечание', key: 'comment', width: 20 },
            { header: 'Вес штуки', key: 'weight', width: 20 }
        ];

        worksheet.addRows(req.body.data);

        worksheet.spliceRows(1, 0, []); // Вставляет пустую строку перед строкой 1

        // Объединяем ячейки в новой первой строке
        worksheet.mergeCells('A1:G1');

        const titleRow = worksheet.getRow(1);

        // Создание заголовков

        // Стиль для заголовка
        titleRow.font = {
            name: 'Arial',
            size: 18,
            bold: true,
            color: { argb: 'FF000000' }
        };
        titleRow.alignment = {
            vertical: 'middle',
            horizontal: 'center',
            wrapText: true
        };
        titleRow.height = 35;

        // Вторая строка - заголовки колонок

        const headerRow = worksheet.getRow(2);

        // Стиль для заголовков колонок
        headerRow.font = {
            name: 'Arial',
            size: 12,
            bold: true,
            italic: false,
            color: { argb: 'FF000000' }
        };
        headerRow.alignment = {
            vertical: 'middle',
            horizontal: 'center',
            wrapText: true
        };
        headerRow.height = 30;

        // Фон для верхних двух рядов

        // Белый, фон 1, более темный оттенок 15% (светло-серый)
        const headerBackground: ExcelJS.FillPattern = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD9D9D9' }
        };

        // Применяем фон к первой строке (заголовок)
        for (let col = 1; col <= worksheet.columnCount; col++) {
            const cell = worksheet.getCell(1, col);
            cell.fill = headerBackground;
        }

        // Применяем фон ко второй строке (заголовки колонок)
        for (let col = 1; col <= worksheet.columnCount; col++) {
            const cell = worksheet.getCell(2, col);
            cell.fill = headerBackground;
        }

        const conditions: Address["condition"][] = [];

        req.body.data.forEach((item: allPositionsInfoTypes) => {
            // Сохраняем condition в отдельный массив
            conditions.push(item.condition || '');
        });

        const lastCol = worksheet.columnCount;
        const lastRow = worksheet.rowCount;

        for (let row = 3; row <= lastRow; row++) {
            const conditionIndex = row - 3;
            const condition = conditions[conditionIndex] ? conditions[conditionIndex].toString().toLowerCase() : '';

            const addressCell = worksheet.getCell(row, 6);

            if (condition.includes('100% брак')) {
                addressCell.font = {
                    color: { argb: 'FFFF0000' },
                };
            } else if (condition.includes('50% брак')) {
                addressCell.font = {
                    color: { argb: 'FFFFC000' },
                };
            } else if (condition.includes('не брак')) {
                addressCell.font = {
                    color: { argb: 'FF70AD47' },
                };
            } else {
                addressCell.font = {
                    color: { argb: 'FF000000' },
                };
            }
        }

        // Тонкие границы для всех ячеек таблицы (начиная со 2-й строки)
        for (let row = 2; row <= lastRow; row++) {
            for (let col = 1; col <= lastCol; col++) {
                const cell = worksheet.getCell(row, col);
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FF000000' } },
                    left: { style: 'thin', color: { argb: 'FF000000' } },
                    bottom: { style: 'thin', color: { argb: 'FF000000' } },
                    right: { style: 'thin', color: { argb: 'FF000000' } }
                };
            }
        }

        // Толстые внешние границы

        // Верхняя граница всей таблицы (строка 2)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(2, col);
            cell.border.top = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Нижняя граница (последняя строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(lastRow, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Левая граница (первая колонка)
        for (let row = 2; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, 1);
            cell.border.left = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Правая граница (последняя колонка)
        for (let row = 2; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, lastCol);
            cell.border.right = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Толстая граница под строкой 2
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(2, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        const baseName = 'Таблица для комплектации.xlsx';

        const filePath = getUniqueExportPath(EXPORT_SHIPMENTS_DIR, baseName);
        await workbook.xlsx.writeFile(filePath);
        console.log('Excel сохранён:', filePath);
        res.json({ success: true });

    } catch (error) {
        console.error('Ошибка создания Excel:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.post('/post/createFilteredExcelListWithHistoryInfo', async (req, res) => {
    try {

        let positions = req.body.data;

        let startingDate = req.body.startingDate;

        if (!startingDate) {
            console.log(startingDate);
            throw new Error("Некорректная стартовая дата");
        }

        if (startingDate) {
            startingDate = startingDate.replace(/[\r\n]+/g, "").trim();
        }

        let parsedStartingDate = parseCustomDate(startingDate)

        if (!parsedStartingDate) {
            throw new Error("Некорректная стартовая дата");
        }

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Остатки');

        worksheet.columns = [
            { header: 'Наименование', key: 'positionName', width: 35 },
            { header: `Остатки товаров на ${startingDate}`, key: 'sumBeforeDate', width: 20 },
            { header: 'Приходы', key: 'income', width: 12 },
            { header: 'Уходы', key: 'outcome', width: 12 },
            { header: 'Дата', key: 'date', width: 15 },
            { header: 'От кого/Кому', key: 'client', width: 20 },
            { header: 'Остаток на складе', key: 'positionAmount', width: 20 }
        ];

        if (Array.isArray(positions)) {
            positions.forEach(position => {
                const { positionName, positionAmount, positionHistory } = position;

                let sumBeforeDate = 0;
                const afterStartingDateHistoryPositions: any[] = [];
                const invalidDateHistoryPositions: any[] = [];

                if (Array.isArray(positionHistory)) {
                    positionHistory.forEach(history => {
                        const historyDate = parseCustomDate(extractStringDateFromString(history.dateOfChange));

                        if (!historyDate) {
                            invalidDateHistoryPositions.push(history);
                            return;
                        }

                        if (historyDate <= parsedStartingDate) {
                            sumBeforeDate += +history.countOfChange;
                        } else {
                            afterStartingDateHistoryPositions.push(history);
                        }
                    });
                }

                if (afterStartingDateHistoryPositions.length === 0) {
                    worksheet.addRow({
                        positionName: positionName || '',
                        sumBeforeDate: Number(sumBeforeDate) || 0,
                        income: '',
                        outcome: '',
                        date: '',
                        client: '',
                        positionAmount: Number(positionAmount) || 0
                    });
                } else {

                    afterStartingDateHistoryPositions.forEach((item, index) => {

                        const changeValue = Number(item.countOfChange) || 0;

                        worksheet.addRow({
                            positionName: index === 0 ? (positionName || '') : '',
                            sumBeforeDate: index === 0 ? (Number(sumBeforeDate) || 0) : '',
                            positionAmount: index === 0 ? (Number(positionAmount) || 0) : '',

                            income: changeValue > 0 ? changeValue : '',
                            outcome: changeValue < 0 ? changeValue : '',
                            date: item.dateOfChange || '',
                            client: item.client || '',
                        });
                    });
                }
            })
        }

        const headerRow = worksheet.getRow(1);

        headerRow.font = {
            name: 'Arial',
            size: 16,
            bold: true,
            italic: false,
            color: { argb: 'FF000000' }
        };

        // Выравнивание по центру
        headerRow.alignment = {
            vertical: 'middle',
            horizontal: 'center',
            wrapText: true
        };

        headerRow.height = 60;

        // Толстые внешние границы для все таблицы

        const lastCol = worksheet.columnCount;
        const lastRow = worksheet.rowCount;

        for (let row = 1; row <= lastRow; row++) {
            for (let col = 1; col <= lastCol; col++) {
                const cell = worksheet.getCell(row, col);

                cell.border = {
                    top: { style: 'thin', color: { argb: 'FF000000' } },
                    left: { style: 'thin', color: { argb: 'FF000000' } },
                    bottom: { style: 'thin', color: { argb: 'FF000000' } },
                    right: { style: 'thin', color: { argb: 'FF000000' } }
                };
            }
        }

        // Добавляем толстые внешние границы для всей таблицы
        // Верхняя граница (первая строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.top = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Нижняя граница (последняя строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(lastRow, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Левая граница (первая колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, 1);
            cell.border.left = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Правая граница (последняя колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, lastCol);
            cell.border.right = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Толстые границы для строки 1

        // Верхняя граница первой строки (уже есть)
        // Нижняя граница первой строки - делаем толстой отдельно
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        const baseName = `Таблица с историей (${startingDate}) начиная с выбранной даты.xlsx`;
        const filePath = getUniqueExportPath(EXPORT_INVENTORY_DIR, baseName);
        await workbook.xlsx.writeFile(filePath);
        console.log('Excel сохранён:', filePath);
        res.json({ success: true });

    } catch (error) {
        console.error('Ошибка создания Excel:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.post('/post/createFilteredExcelListWithAllInfo', async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Остатки');

        worksheet.columns = [
            { header: 'Наименование', key: 'positionName', width: 40 },
            { header: 'Вес штуки', key: 'positionWeight', width: 15 },
            { header: 'Количество', key: 'positionAmount', width: 15 },
            { header: 'Адреса', key: 'positionAddressesName', width: 15 },
            { header: 'Брак/Не брак', key: 'positionAddressesCondition', width: 15 }
        ];

        worksheet.addRows(req.body.data);

        // Стилизация заголовков строка 1
        const headerRow = worksheet.getRow(1);

        headerRow.font = {
            name: 'Arial',
            size: 16,
            bold: true,
            italic: false,
            color: { argb: 'FF000000' }
        };

        // Выравнивание по центру
        headerRow.alignment = {
            vertical: 'middle',
            horizontal: 'center',
            wrapText: true
        };

        headerRow.height = 40;

        // Толстые внешние границы для все таблицы

        const lastCol = worksheet.columnCount;
        const lastRow = worksheet.rowCount;

        for (let row = 1; row <= lastRow; row++) {
            for (let col = 1; col <= lastCol; col++) {
                const cell = worksheet.getCell(row, col);

                cell.border = {
                    top: { style: 'thin', color: { argb: 'FF000000' } },
                    left: { style: 'thin', color: { argb: 'FF000000' } },
                    bottom: { style: 'thin', color: { argb: 'FF000000' } },
                    right: { style: 'thin', color: { argb: 'FF000000' } }
                };
            }
        }

        // Добавляем толстые внешние границы для всей таблицы
        // Верхняя граница (первая строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.top = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Нижняя граница (последняя строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(lastRow, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Левая граница (первая колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, 1);
            cell.border.left = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Правая граница (последняя колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, lastCol);
            cell.border.right = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Толстые границы для строки 1

        // Верхняя граница первой строки (уже есть)
        // Нижняя граница первой строки - делаем толстой отдельно
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        const baseName = 'Таблица со всей основной информацией.xlsx';
        const filePath = getUniqueExportPath(EXPORT_INVENTORY_DIR, baseName);
        await workbook.xlsx.writeFile(filePath);
        console.log('Excel сохранён:', filePath);
        res.json({ success: true });

    } catch (error) {
        console.error('Ошибка создания Excel:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.post('/post/createFilteredExcelList', async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Остатки');

        worksheet.columns = [
            { header: 'Наименование', key: 'positionName', width: 40 },
            { header: 'Остаток', key: 'positionAmount', width: 15 },
            { header: 'Вес одной штуки', key: 'positionWeight', width: 30 }
        ];

        worksheet.addRows(req.body.data);

        // Стилизация заголовков строка 1
        const headerRow = worksheet.getRow(1);

        headerRow.font = {
            name: 'Arial',
            size: 16,
            bold: true,
            italic: false,
            color: { argb: 'FF000000' }
        };

        // Выравнивание по центру
        headerRow.alignment = {
            vertical: 'middle',
            horizontal: 'center',
            wrapText: true
        };

        headerRow.height = 40;

        // Толстые внешние границы для все таблицы

        const lastCol = worksheet.columnCount;
        const lastRow = worksheet.rowCount;

        for (let row = 1; row <= lastRow; row++) {
            for (let col = 1; col <= lastCol; col++) {
                const cell = worksheet.getCell(row, col);

                cell.border = {
                    top: { style: 'thin', color: { argb: 'FF000000' } },
                    left: { style: 'thin', color: { argb: 'FF000000' } },
                    bottom: { style: 'thin', color: { argb: 'FF000000' } },
                    right: { style: 'thin', color: { argb: 'FF000000' } }
                };
            }
        }

        // Добавляем толстые внешние границы для всей таблицы
        // Верхняя граница (первая строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.top = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Нижняя граница (последняя строка)
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(lastRow, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Левая граница (первая колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, 1);
            cell.border.left = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Правая граница (последняя колонка)
        for (let row = 1; row <= lastRow; row++) {
            const cell = worksheet.getCell(row, lastCol);
            cell.border.right = { style: 'medium', color: { argb: 'FF000000' } };
        }

        // Толстые границы для строки 1

        // Верхняя граница первой строки (уже есть)
        // Нижняя граница первой строки - делаем толстой отдельно
        for (let col = 1; col <= lastCol; col++) {
            const cell = worksheet.getCell(1, col);
            cell.border.bottom = { style: 'medium', color: { argb: 'FF000000' } };
        }

        const baseName = 'Таблица с остатками.xlsx';
        const filePath = getUniqueExportPath(EXPORT_INVENTORY_DIR, baseName); // или EXPORT_SHIPMENTS_DIR
        await workbook.xlsx.writeFile(filePath);
        console.log('Excel сохранён:', filePath);
        res.json({ success: true });

    } catch (error) {
        console.error('Ошибка создания Excel:', error);
        res.status(500).json({ error: getErrorMessage(error) });
    }
});


app.post('/post/openSticker', async (req, res) => {
    try {
        const stickerPath = req.body.stickerPath

        console.log('stickerPath:' + stickerPath)

        try {
            await fs.access(stickerPath);
        } catch {
            return res.status(404).json({
                success: false,
                error: 'Файл не найден',
                attemptedPath: stickerPath
            });
        }

        await open(stickerPath);
        return res.json({ success: true, message: 'Файл открыт' });

    }
    catch (error) {
        console.error('Ошибка поиска наклейки:', error);
        return res.status(500).json({ error: getErrorMessage(error) });
    }
});

app.listen(PORT, () => { console.log(`Server Started on Port ${PORT}`); });