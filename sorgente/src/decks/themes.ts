import type { Theme } from './types'
const T = (bg: string, bg2: string, surface: string, surface2: string, line: string, line2: string, red: string, red2: string, redDeep: string, gold: string, gold2: string, arc: string, arc2: string): Theme =>
  ({ bg, bg2, surface, surface2, line, line2, red, red2, redDeep, gold, gold2, arc, arc2 })
export const THEMES: Record<string, Theme> = {
  stark:    T('#07090D', '#0B0E14', '#10141C', '#161C27', '#222A37', '#2E3848', '#C8102E', '#E8243F', '#7A0A1C', '#F2B33D', '#FFD27A', '#5BC2F5', '#A8E1FF'),
  doom:     T('#050806', '#080C09', '#0D130F', '#131B15', '#1E2A22', '#2A3A30', '#1E8E4E', '#36C56E', '#0C3D22', '#C4CEC8', '#EEF3F0', '#57D98A', '#B6F2CE'),
  hulk:     T('#08060C', '#0C0912', '#130F1B', '#1A1525', '#2A2238', '#3A2F4D', '#5E9E12', '#86D21F', '#2A4A08', '#C9A6FF', '#E6D6FF', '#A6F03C', '#D8FFA0'),
  shield:   T('#05080C', '#080C12', '#0D131B', '#131B26', '#1E2A38', '#2A3A4C', '#2C6E96', '#45A3D6', '#12344A', '#DCE4EE', '#F5F8FC', '#8FDFFF', '#CDF1FF'),
  hydra:    T('#0A0705', '#0F0B08', '#17110C', '#201811', '#33261B', '#463426', '#B8420F', '#F06A1E', '#5A1F06', '#F0E4C4', '#FFF6DE', '#FFC933', '#FFE48F'),
  avengers: T('#06070D', '#090B14', '#0E111D', '#141829', '#20263C', '#2C3452', '#2F49D1', '#5670F5', '#16226B', '#F4F6FB', '#FFFFFF', '#FF5468', '#FFA6B1'),
  thunderbolts: T('#07080A', '#0B0D10', '#111418', '#181C22', '#252B33', '#343C47', '#59677A', '#8A9BB0', '#262E38', '#FFFFFF', '#FFFFFF', '#FFD60A', '#FFEE99'),
  witch:    T('#0C0509', '#12080D', '#1B0D14', '#25121C', '#3A1E2C', '#50293C', '#C2185B', '#F0478A', '#5E0C2C', '#FFD3E2', '#FFF0F5', '#F5D547', '#FFF0A8'),
  thor:     T('#05070D', '#080B14', '#0D121E', '#131A2A', '#1F2A40', '#2B3A57', '#1D5FD6', '#4D8DFF', '#0F2E6B', '#E8ECF2', '#FFFFFF', '#7DF9FF', '#D0FDFF'),
  thanos:   T('#09060D', '#0D0913', '#140E1D', '#1B1428', '#2B203C', '#3B2D52', '#6D2FD0', '#9257F2', '#34126B', '#F2BE3D', '#FFDD85', '#F59E0B', '#FFD08A'),
}
