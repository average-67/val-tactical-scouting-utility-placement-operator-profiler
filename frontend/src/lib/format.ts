export const mapTitle = (map: string) => map[0].toUpperCase() + map.slice(1)

/** Several values in one URL parameter: "omen,fade". */
export const csv = (s?: string) => (s ? s.split(',') : [])
