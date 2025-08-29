import { Shield, Globe, Clock, User, Building, Calendar } from 'lucide-react';
import type { WhoisResult, DNSResult } from '../utils/types';

interface ResultCardsProps {
  domain: string;
  whois: WhoisResult | null;
  dns: DNSResult[];
}

export function ResultCards({ domain, whois, dns }: ResultCardsProps) {
  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
  };

  const statusToText = (status?: string | string[]) => {
    if (!status) return '—';
    return Array.isArray(status) ? status.join(', ') : status;
  };

  const pickStatusKey = (status?: string | string[]) => {
    const s = (Array.isArray(status) ? status[0] : status)?.toLowerCase() || '';
    if (s === 'ok' || s === 'active') return 'ok';
    if (s === 'clienttransferprohibited') return 'ctp';
    return 'other';
  };

  const statusBadgeClass = (status?: string | string[]) => {
    const key = pickStatusKey(status);
    if (key === 'ok') return 'text-green-700 bg-green-100';
    if (key === 'ctp') return 'text-orange-700 bg-orange-100';
    return 'text-gray-700 bg-gray-100';
    // add dark: variants if you’re supporting dark mode
  };

  const nameServers = whois?.nameServers ?? [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* WHOIS Card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow">
        <div className="bg-teal-600 px-6 py-4">
          <div className="flex items-center">
            <Shield className="mr-3 h-6 w-6 text-white" />
            <h3 className="text-lg font-semibold text-white">WHOIS Information</h3>
          </div>
        </div>

        <div className="p-6">
          {!whois ? (
            <p className="text-sm text-gray-600">No WHOIS record found for <span className="font-mono">{domain}</span>.</p>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center">
                    <Globe className="mr-2 h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-700">Domain</span>
                  </div>
                  <p className="font-mono text-sm text-gray-900">{whois.domain || domain}</p>
                </div>

                <div>
                  <div className="mb-2 flex items-center">
                    <Building className="mr-2 h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-700">Registrar</span>
                  </div>
                  <p className="text-sm text-gray-900">{whois.registrar ?? '—'}</p>
                </div>

                <div>
                  <div className="mb-2 flex items-center">
                    <User className="mr-2 h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-700">Registrant</span>
                  </div>
                  <p className="text-sm text-gray-900">{whois.registrant ?? '—'}</p>
                </div>

                <div>
                  <div className="mb-2 flex items-center">
                    <Calendar className="mr-2 h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-700">Registration</span>
                  </div>
                  <p className="text-sm text-gray-900">{formatDate(whois.registrationDate)}</p>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Status</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadgeClass(whois.status)}`}>
                    {statusToText(whois.status)}
                  </span>
                </div>
                <div className="flex items-center text-sm text-gray-700">
                  <Clock className="mr-2 h-4 w-4 text-gray-500" />
                  <span>Expires: {formatDate(whois.expirationDate)}</span>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h4 className="mb-2 text-sm font-medium text-gray-700">Name Servers</h4>
                {nameServers.length === 0 ? (
                  <p className="text-sm text-gray-600">—</p>
                ) : (
                  <ul className="space-y-1">
                    {nameServers.map((ns, i) => (
                      <li key={`${ns}-${i}`} className="font-mono text-sm text-gray-900">
                        {ns}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* DNS Card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow">
        <div className="bg-gray-800 px-6 py-4">
          <div className="flex items-center">
            <Globe className="mr-3 h-6 w-6 text-white" />
            <h3 className="text-lg font-semibold text-white">DNS Records</h3>
          </div>
        </div>

        <div className="p-6">
          {dns.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">No DNS records found</p>
          ) : (
            <div className="space-y-3">
              {dns.map((record: DNSResult, idx: number) => (
                <div key={`${record.recordType}-${record.value}-${idx}`} className="rounded-lg border bg-gray-50 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="rounded bg-teal-100 px-2.5 py-1 text-xs font-medium text-teal-800">
                      {record.recordType}
                    </span>
                    <span className="text-xs text-gray-500">TTL: {Number.isFinite(record.ttl) ? `${record.ttl}s` : '—'}</span>
                  </div>
                  <p className="break-all font-mono text-sm text-gray-900">{record.value || '—'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
