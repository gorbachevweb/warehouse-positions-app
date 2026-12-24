import type { ToasterProps } from 'react-hot-toast';

export const toastOptions: ToasterProps['toastOptions'] = {
    duration: 8000,
    style: {
        background: '#1f2937',
        color: '#f9fafb',
        fontSize: '14px',
        padding: '12px 16px',
        borderRadius: '10px',
        maxWidth: '480px',
        boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
    },
    success: {
        style: {
            border: '4px solid #22c55e',
        },
        iconTheme: {
            primary: '#22c55e',
            secondary: '#1f2937',
        },
    },
    error: {
        duration: 10000,
        style: {
            border: '4px solid #ef4444',
        },
        iconTheme: {
            primary: '#ef4444',
            secondary: '#1f2937',
        },
    },
};