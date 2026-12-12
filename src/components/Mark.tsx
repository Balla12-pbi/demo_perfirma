// The Perfirma mark: a rounded F in eucalyptus, with a sage tab beneath its lower arm.
// `light` is for dark backgrounds: the F in linen.
export function Mark ({ size = 26, light = false }: { size?: number, light?: boolean }) {
  const f = light ? '#EDE4D3' : '#2F4A43'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7.4" y="13.9" width="7.3" height="4.2" rx="2.1" fill="#A8B9A0" />
      <rect x="5.4" y="2" width="5.1" height="20" rx="2.55" fill={f} />
      <rect x="5.4" y="2" width="13.2" height="5.3" rx="2.65" fill={f} />
      <rect x="5.4" y="7.9" width="13.2" height="5.2" rx="2.6" fill={f} />
      <rect x="5.4" y="4" width="5.1" height="8" fill={f} />
    </svg>
  )
}
