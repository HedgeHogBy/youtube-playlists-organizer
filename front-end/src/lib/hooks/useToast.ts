'use client';

// Hook for managing toast notifications
// Requirements: 1.7, 2.9, 8.5

import { useState, useCallback } from 'react';
import { type ToastType } from '@/components/error/Toast';

interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  error?: unknown;
  duration?: number;
}

/**
 * Hook for managing toast notifications
 */
export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback(
    (type: ToastType, message: string, error?: unknown, duration?: number) => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, type, message, error, duration }]);
      return id;
    },
    [],
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showSuccess = useCallback(
    (message: string, duration?: number) => {
      return addToast('success', message, undefined, duration);
    },
    [addToast],
  );

  const showError = useCallback(
    (error: unknown, duration?: number) => {
      return addToast('error', '', error, duration);
    },
    [addToast],
  );

  const showInfo = useCallback(
    (message: string, duration?: number) => {
      return addToast('info', message, undefined, duration);
    },
    [addToast],
  );

  const clearAll = useCallback(() => {
    setToasts([]);
  }, []);

  return {
    toasts,
    addToast,
    removeToast,
    showSuccess,
    showError,
    showInfo,
    clearAll,
  };
}
