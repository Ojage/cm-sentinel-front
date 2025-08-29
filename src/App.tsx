import React, { useState } from 'react';
import { DomainForm } from './components/DomainForm';
import { ResultCards } from './components/ResultCards';
import { TyposTable } from './components/TyposTable';
import { ErrorBanner } from './components/ErrorBanner';
import { EmptyState } from './components/EmptyState';
import { apiClient } from './utils/api';
import type { DomainInspectionResponse, ApiError } from './utils/types';
import cmSentinelLogo from "./assets/images/cmSentinelLogo.png";
import { Header } from './components/Header';

function App() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<DomainInspectionResponse | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [lastSearchedDomain, setLastSearchedDomain] = useState<string>('');

  const handleDomainSubmit = async (domain: string) => {
    setLoading(true);
    setError(null);
    setLastSearchedDomain(domain);

    const response = await apiClient.inspectDomain({ domain });

    if (response.success) {
      setResults(response.data);
    } else {
      setError(response.error);
      setResults(null);
    }

    setLoading(false);
  };

  const handleRetry = () => {
    if (lastSearchedDomain) {
      handleDomainSubmit(lastSearchedDomain);
    }
  };

  const handleDismissError = () => {
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <Header logoSrc={cmSentinelLogo} />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Domain Input Form */}
          <div className="max-w-2xl mx-auto">
            <DomainForm onSubmit={handleDomainSubmit} loading={loading} />
          </div>

          {/* Error Banner */}
          {error && (
            <div className="max-w-4xl mx-auto">
              <ErrorBanner 
                error={error} 
                onDismiss={handleDismissError}
                onRetry={handleRetry}
              />
            </div>
          )}

          {/* Results Section */}
          {results ? (
            <div className="space-y-8">
              {/* Results Header */}
              <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  Analysis Results for {results.domain}
                </h2>
                <p className="text-gray-600">
                  Last updated: {new Date(results.timestamp).toLocaleString()}
                </p>
              </div>

              {/* WHOIS and DNS Cards */}
              <ResultCards 
                domain={results.domain}
                whois={results.whois}
                dns={results.dns}
              />

              {/* Typosquatting Table */}
              <TyposTable variants={results.typosquattingVariants} />
            </div>
          ) : !loading && !error && (
            /* Empty State */
            <EmptyState />
          )}

          {/* Loading State */}
          {loading && (
            <div className="max-w-4xl mx-auto">
              <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
                  <div className="h-4 bg-gray-200 rounded w-5/6 mx-auto"></div>
                </div>
                <p className="text-gray-600 mt-4">Analyzing domain security...</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-gray-600">
            <p>CM Sentinel - Professional domain security analysis for .cm domains</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;