import { ShieldCheck } from 'lucide-react';

type HeaderProps = {
    logoSrc: string;                // e.g. import cmSentinelLogo from '@/assets/cmsentinel.png'
    homeHref?: string;              // default '/'
    title?: string;                 // default 'CM Sentinel'
    subtitle?: string;              // default '.cm domain security analysis'
};

export function Header({
    logoSrc,
    homeHref = '/',
    title = 'CM Sentinel',
    subtitle = 'Comprehensive .cm domain security analysis',
}: HeaderProps) {
    return (
        <header role="banner" className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-gray-200 dark:bg-gray-950/80 dark:border-gray-800">
            {/* Skip link for screen readers / keyboard users */}
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 rounded bg-teal-600 px-3 py-2 text-white"
            >
                Skip to content
            </a>

            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between py-4">
                    {/* Brand */}
                    <a
                        href={homeHref}
                        aria-label={`${title} home`}
                        className="group inline-flex items-center gap-3"
                    >
                        <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-teal-700/20 bg-teal-600 text-white dark:ring-teal-400/20">
                            {/* Prefer the raster logo; fallback to an icon if it fails */}
                            <img
                                src={logoSrc}
                                alt=""
                                width={40}
                                height={40}
                                loading="eager"
                                decoding="async"
                                className="h-10 w-10 rounded-lg object-contain"
                                onError={(e) => {
                                    // graceful fallback: lucide icon
                                    (e.currentTarget.style as any).display = 'none';
                                }}
                            />
                            <ShieldCheck
                                className="pointer-events-none absolute inset-0 m-auto h-5 w-5 opacity-0 group-[img[style*='display: none']]:opacity-100"
                                aria-hidden="true"
                            />
                        </span>

                        <span className="flex flex-col">
                            <span className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                                {title}
                            </span>
                            <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                                {subtitle}
                            </span>
                        </span>
                    </a>

                    {/* Right-side actions (optional placeholders) */}
                    <div className="flex items-center gap-2">
                        {/* Example: theme/system toggle or GitHub link could go here */}
                        {/* <ThemeToggle /> / <a href="…" className="btn">GitHub</a> */}
                    </div>
                </div>
            </div>
        </header>
    );
}
