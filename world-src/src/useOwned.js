import { useEffect, useMemo } from 'react'

// A GPU resource (texture or material) this component owns: made once, disposed on unmount.
// The worlds remount on every loop, so without this each loop would leak textures and shaders.
export function useOwned(make) {
  const r = useMemo(make, [])
  useEffect(() => () => [].concat(r).forEach((x) => x?.dispose?.()), [r])
  return r
}
