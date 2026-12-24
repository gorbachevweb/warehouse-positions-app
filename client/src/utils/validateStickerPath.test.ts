import { describe, it, expect } from 'vitest';
import { validateStickerPath } from './validateStickerPath';

describe('validateStickerPath', () => {
    it('пропускает корректный путь к .docx с прямыми слешами', () => {
        const result = validateStickerPath('stickers/kAMAZ/label.docx');
        expect(result).toEqual({ isValid: true, error: null });
    });

    it('отклоняет путь с обратными слешами', () => {
        const result = validateStickerPath('stickers\\kAMAZ\\label.docx');
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('обратные слеши');
    });

    it('отклоняет путь без .docx или с дублирующимся .docx', () => {
        expect(validateStickerPath('stickers/label.pdf').isValid).toBe(false);
        expect(validateStickerPath('stickers/label.docx.docx').isValid).toBe(false);
    });
});