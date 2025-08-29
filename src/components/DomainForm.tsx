import React, { useState } from 'react';
import { Search, Loader2 } from 'lucide-react';

interface DomainFormProps {
  onSubmit: (domain: string) => void;
  loading: boolean;
}

export const DomainForm: React.FC<DomainFormProps> = ({ onSubmit, loading }) => {
  const [domain, setDomain] = useState('');
  const [error, setError] = useState('');

  const validateDomain = (value: string): boolean => {
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.cm$/;
    return domainRegex.test(value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!domain.trim()) {
      setError('Please enter a domain');
      return;
    }

    if (!validateDomain(domain.trim())) {
      setError('Please enter a valid .cm domain (e.g., example.cm)');
      return;
    }

    onSubmit(domain.trim().toLowerCase());
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setDomain(value);
    if (error) setError('');
  };

  return (
    <div className="bg-white rounded-xl p-8" style={{border: "1px solid gainsboro"}}>
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Domain Inspector</h2>
        <p className="text-gray-600">Enter a .cm domain to analyze its security and registration details</p>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="domain-input" className="block text-sm font-medium text-gray-700 mb-2">
            Domain Name
          </label>
          <div className="relative">
            <input
              id="domain-input"
              type="text"
              value={domain}
              onChange={handleInputChange}
              placeholder="example.cm"
              className={`w-full px-4 py-3 border-2 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-colors ${
                error ? 'border-red-300' : 'border-gray-300'
              } ${loading ? 'bg-gray-50' : 'bg-white'}`}
              disabled={loading}
              aria-describedby={error ? 'domain-error' : undefined}
              autoComplete="off"
              spellCheck="false"
            />
            <div className="absolute inset-y-0 right-0 flex items-center pr-3">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
          </div>
          {error && (
            <p id="domain-error" className="mt-2 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !domain.trim()}
          className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2"
          aria-describedby="submit-help"
        >
          {loading ? (
            <>
              <Loader2 className="animate-spin h-5 w-5 inline-block mr-2" />
              Inspecting Domain...
            </>
          ) : (
            <>
              <Search className="h-5 w-5 inline-block mr-2" />
              Inspect Domain
            </>
          )}
        </button>
        
        <p id="submit-help" className="text-xs text-gray-500 text-center">
          We'll analyze WHOIS data, DNS records, and potential security threats
        </p>
      </form>
    </div>
  );
};