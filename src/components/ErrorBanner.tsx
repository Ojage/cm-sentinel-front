import React from 'react';
import { AlertCircle, X, RefreshCw } from 'lucide-react';
import type { ApiError } from '../utils/types';

interface ErrorBannerProps {
  error: ApiError;
  onDismiss: () => void;
  onRetry?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ error, onDismiss, onRetry }) => {
  const getErrorIcon = (code?: string) => {
    switch (code) {
      case 'NETWORK_ERROR':
      case 'TIMEOUT':
        return <RefreshCw className="h-5 w-5 text-red-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-red-500" />;
    }
  };

  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6" role="alert">
      <div className="flex items-start">
        <div className="flex-shrink-0">
          {getErrorIcon(error.code)}
        </div>
        <div className="ml-3 flex-1">
          <h3 className="text-sm font-medium text-red-800">
            {error.code === 'NETWORK_ERROR' ? 'Network Error' : 'Inspection Failed'}
          </h3>
          <div className="mt-1 text-sm text-red-700">
            <p>{error.message}</p>
            {error.details && (
              <p className="mt-1 text-xs text-red-600">{error.details}</p>
            )}
          </div>
          {onRetry && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onRetry}
                className="bg-red-100 hover:bg-red-200 text-red-800 px-3 py-1 rounded-md text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
              >
                <RefreshCw className="h-3 w-3 inline mr-1" />
                Try Again
              </button>
            </div>
          )}
        </div>
        <div className="flex-shrink-0 ml-3">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex text-red-400 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 rounded-md"
            aria-label="Dismiss error"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};