export function SectionAtmosphere({
  variant,
}: {
  variant: 'navy-grid' | 'navy-beam' | 'pearl-grid' | 'porcelain-grid' | 'mist-matrix' | 'cobalt-horizon'
}) {
  return <div className={`section-atmosphere atmosphere-${variant}`} aria-hidden="true" />
}

export function PhilosophySymbol({ kind }: { kind: 'kaizen' | 'kodawari' | 'kizuna' | 'gaman' }) {
  return (
    <svg className="philosophy-symbol-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">
      {kind === 'kaizen' && (
        <g>
          <circle cx="60" cy="60" r="44" stroke="rgba(39, 40, 60, 0.09)" strokeDasharray="3 5" />
          <circle cx="60" cy="60" r="30" stroke="rgba(52, 87, 213, 0.24)" />
          <circle cx="60" cy="60" r="14" stroke="rgba(81, 74, 133, 0.32)" />
          <path d="M60 12 V26 M60 94 V108 M12 60 H26 M94 60 H108" stroke="rgba(184, 155, 114, 0.32)" />
        </g>
      )}
      {kind === 'kodawari' && (
        <g>
          <rect x="20" y="20" width="80" height="80" rx="8" stroke="rgba(39, 40, 60, 0.09)" />
          <rect x="34" y="34" width="52" height="52" rx="4" stroke="rgba(52, 87, 213, 0.24)" />
          <rect x="48" y="48" width="24" height="24" stroke="rgba(236, 138, 44, 0.36)" />
        </g>
      )}
      {kind === 'kizuna' && (
        <g>
          <circle cx="46" cy="60" r="28" stroke="rgba(52, 87, 213, 0.24)" />
          <circle cx="74" cy="60" r="28" stroke="rgba(81, 74, 133, 0.3)" />
          <line x1="20" y1="60" x2="100" y2="60" stroke="rgba(184, 155, 114, 0.28)" strokeDasharray="3 4" />
        </g>
      )}
      {kind === 'gaman' && (
        <g>
          <path d="M22 92 H46 V70 H70 V48 H96 V26" stroke="rgba(52, 87, 213, 0.28)" strokeWidth="1.6" />
          <path d="M22 100 H98" stroke="rgba(39, 40, 60, 0.1)" />
          <circle cx="96" cy="26" r="4.5" fill="rgba(236, 138, 44, 0.55)" />
        </g>
      )}
    </svg>
  )
}
