export interface ValidResult {
    isValid: true;
    error: null;
}

export interface InvalidResult {
    isValid: false;
    error: string;
}

export function validateStickerPath(path: string): (ValidResult | InvalidResult) {
    if (path.includes('\\')) {
        return {
            isValid: false,
            error: `Путь содержит обратные слеши (\\). Допустимы только прямые слеши (/) ${path}`
        };
    }

    const pathParts = path.split('/');
    const fileName = pathParts[pathParts.length - 1];

    if (!fileName) {
        return {
            isValid: false,
            error: `Некорректный путь: ${path}`
        };
    }


    const docxMatches = fileName.match(/\.docx/gi);
    const docxCount = docxMatches ? docxMatches.length : 0;

    const endsWithDocx = fileName.toLowerCase().endsWith('.docx');
    const hasSingleDocx = docxCount === 1;

    if (!endsWithDocx || !hasSingleDocx) {
        return {
            isValid: false,
            error: `Некорректное расширение файла. Допустимо только одно расширение .docx в конце имени ${path}`
        };
    }

    return {
        isValid: true,
        error: null
    };
}