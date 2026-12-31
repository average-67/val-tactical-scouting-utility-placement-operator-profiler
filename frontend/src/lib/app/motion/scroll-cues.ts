const MORE_BELOW_PX = 40

export type ScrollCues = { more: boolean; away: boolean }

export function scrollCues(top: number, height: number, view: number): ScrollCues {
  return { more: height - top - view > MORE_BELOW_PX, away: top > view }
}
