/** Logo regions in the traced source file's coordinates (1080x1080 px): [x, y, width, height]. */
export const MARK_BOX = [373.7, 263, 316.3, 333.3] as const;
export const WORD_BOX = [40, 619.7, 999.5, 196] as const;
/** Centre of the mark (the middle of its bounding box). */
export const MARK_CENTRE = [MARK_BOX[0] + MARK_BOX[2] / 2, MARK_BOX[1] + MARK_BOX[3] / 2] as const;
