import React from 'react';
import { Search, Globe, Shield } from 'lucide-react';

export const EmptyState: React.FC = () => {
  return (
    <div className="bg-white rounded-xl p-12 text-center" style={{border: "1px solid gainsboro"}}>
      <div className="mb-6">
        <div className="flex justify-center space-x-4 mb-4">
          <div className="bg-teal-100 p-3 rounded-full">
            <Search className="h-8 w-8 text-teal-600" />
          </div>
          <div className="bg-blue-100 p-3 rounded-full">
            <Globe className="h-8 w-8 text-blue-600" />
          </div>
          <div className="bg-green-100 p-3 rounded-full">
            <Shield className="h-8 w-8 text-green-600" />
          </div>
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Ready to Inspect Domains
        </h3>
        <p className="text-gray-600 max-w-md mx-auto">
          Enter a .cm domain above to get detailed WHOIS information, DNS records, and typosquatting analysis to protect your brand.
        </p>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto text-left">
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-1">WHOIS Data</h4>
          <p className="text-sm text-gray-600">Registration details, ownership information, and expiration dates</p>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-1">DNS Records</h4>
          <p className="text-sm text-gray-600">A, MX, TXT, CNAME, and other DNS record types</p>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-1">Security Analysis</h4>
          <p className="text-sm text-gray-600">Detect potential typosquatting and brand protection threats</p>
        </div>
      </div>
    </div>
  );
};