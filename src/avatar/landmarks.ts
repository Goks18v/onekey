// Which of MediaPipe FaceLandmarker's 478 landmarks the avatar rig uses. Numbers are the model's own indices;
// "A" is the left side of the PICTURE (the subject's right eye), "B" the right side of the picture.

/** The full face outline, in order around the face. Every second point is used. */
export const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

export const EYE = {
  A: { outer: 33, inner: 133, up: [246, 160, 159, 158, 173], low: [7, 144, 145, 153, 155], iris: [468, 469, 470, 471, 472] },
  B: { outer: 263, inner: 362, up: [466, 387, 386, 385, 398], low: [249, 373, 374, 380, 382], iris: [473, 474, 475, 476, 477] },
} as const;

export const BROW = { A: [70, 63, 105, 107], B: [336, 334, 293, 300] } as const;

export const MOUTH = {
  cornerA: 61,
  cornerB: 291,
  up: [40, 37, 0, 267, 270],
  low: [321, 314, 17, 84, 91],
  innerCornerA: 78,
  innerCornerB: 308,
  innerUp: [81, 13, 311],
  innerLow: [402, 14, 178],
} as const;

export const NOSE = [168, 6, 1, 98, 327];
export const CHEEK = { A: [205, 36], B: [425, 266] };
export const FOREHEAD = [9, 151];

/** Landmarks the rig needs, so a caller can check that a detection is complete. */
export const REQUIRED: number[] = [
  ...FACE_OVAL,
  EYE.A.outer, EYE.A.inner, ...EYE.A.up, ...EYE.A.low, ...EYE.A.iris,
  EYE.B.outer, EYE.B.inner, ...EYE.B.up, ...EYE.B.low, ...EYE.B.iris,
  ...BROW.A, ...BROW.B,
  MOUTH.cornerA, MOUTH.cornerB, ...MOUTH.up, ...MOUTH.low, MOUTH.innerCornerA, MOUTH.innerCornerB, ...MOUTH.innerUp, ...MOUTH.innerLow,
  ...NOSE, ...CHEEK.A, ...CHEEK.B, ...FOREHEAD,
];
