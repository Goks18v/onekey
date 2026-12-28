// The OneKey symbol: two wings and a diamond (y down).
export const MARK = [[[60, 4], [60, 42], [24, 78], [4, 60]], [[73.2, 4], [73.2, 42], [109.2, 78], [129.2, 60]], [[66.6, 52], [92, 78], [66.6, 106], [41.2, 78]]];
export const MARK_BOX = [2.8, 2.5, 127.7, 105];
export const markSvg = cls => `<svg class="${cls}" viewBox="${MARK_BOX.join(' ')}" aria-hidden="true">${MARK.map(p => `<polygon points="${p.map(q => q.join()).join(' ')}"/>`).join('')}</svg>`;
