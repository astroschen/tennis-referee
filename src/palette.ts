export interface PaletteEntry {
  key: string
  name: string
  main: string
  deep: string
}

export const PALETTE: PaletteEntry[] = [
  { key: 'red', name: '红', main: '#F09595', deep: '#501313' },
  { key: 'blue', name: '蓝', main: '#85B7EB', deep: '#0C2A4A' },
  { key: 'green', name: '绿', main: '#97C459', deep: '#173404' },
  { key: 'amber', name: '橙', main: '#FAC775', deep: '#412402' },
  { key: 'purple', name: '紫', main: '#AFA9EC', deep: '#26215C' },
  { key: 'teal', name: '青', main: '#5DCAA5', deep: '#04342C' },
  { key: 'pink', name: '粉', main: '#ED93B1', deep: '#4B1528' },
  { key: 'gray', name: '灰', main: '#B4B2A9', deep: '#2C2C2A' },
]

export function paletteOf(key: string): PaletteEntry {
  return PALETTE.find((p) => p.key === key) ?? PALETTE[0]
}
