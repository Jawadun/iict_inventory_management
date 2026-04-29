export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatStockStatus(current: number, threshold: number): {
  label: string;
  color: string;
  bg: string;
} {
  if (current === 0) {
    return { label: 'Out of Stock', color: 'text-red-700', bg: 'bg-red-100' };
  }
  if (current <= threshold) {
    return { label: 'Low Stock', color: 'text-yellow-700', bg: 'bg-yellow-100' };
  }
  return { label: 'In Stock', color: 'text-green-700', bg: 'bg-green-100' };
}

export function formatStatus(status: string): {
  label: string;
  color: string;
  bg: string;
} {
  const statusMap: Record<string, { color: string; bg: string }> = {
    pending: { color: 'text-yellow-700', bg: 'bg-yellow-100' },
    approved: { color: 'text-blue-700', bg: 'bg-blue-100' },
    rejected: { color: 'text-red-700', bg: 'bg-red-100' },
    issued: { color: 'text-green-700', bg: 'bg-green-100' },
    draft: { color: 'text-gray-700', bg: 'bg-gray-100' },
    published: { color: 'text-green-700', bg: 'bg-green-100' },
    closed: { color: 'text-gray-700', bg: 'bg-gray-100' },
    cancelled: { color: 'text-red-700', bg: 'bg-red-100' },
    paid: { color: 'text-green-700', bg: 'bg-green-100' },
    unpaid: { color: 'text-red-700', bg: 'bg-red-100' },
    good: { color: 'text-green-700', bg: 'bg-green-100' },
    damaged: { color: 'text-red-700', bg: 'bg-red-100' },
    partial: { color: 'text-yellow-700', bg: 'bg-yellow-100' },
  };

  const config = statusMap[status] || { color: 'text-gray-700', bg: 'bg-gray-100' };
  return { label: status.charAt(0).toUpperCase() + status.slice(1), ...config };
}

export function getErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    return (error as { message: string }).message;
  }
  return 'An unexpected error occurred';
}

export function getFormErrors(error: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  if (error && typeof error === 'object' && 'details' in error) {
    const details = (error as { details?: Array<{ field: string; message: string }> }).details;
    if (Array.isArray(details)) {
      details.forEach((d) => {
        if (d.field && d.message) {
          errors[d.field] = d.message;
        }
      });
    }
  }
  return errors;
}
