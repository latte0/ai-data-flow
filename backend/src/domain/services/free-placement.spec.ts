import { nextFreeSlot, nextFreeY } from './free-placement';

const at = (positionX: number, positionY: number) => ({ positionX, positionY });

describe('nextFreeSlot', () => {
  it('何も無ければ左上から、4列ずつ並べる', () => {
    const placed: Array<ReturnType<typeof at>> = [];
    for (let i = 0; i < 6; i++) placed.push(nextFreeSlot(placed));
    expect(placed).toEqual([at(0, 0), at(280, 0), at(560, 0), at(840, 0), at(0, 200), at(280, 200)]);
  });

  it('既にあるものと重なる場所は避ける', () => {
    expect(nextFreeSlot([at(100, 50)])).toEqual(at(560, 0));
    expect(nextFreeSlot([at(-5000, 9000)])).toEqual(at(0, 0));
  });
});

describe('nextFreeY', () => {
  it('いちばん下の要素の下を返す。何も無ければ初期値', () => {
    expect(nextFreeY([], 80, 120)).toBe(80);
    expect(nextFreeY([at(0, 300), at(0, 100)], 80, 120)).toBe(420);
    expect(nextFreeY([at(0, -500)], 80, 120)).toBe(80);
  });
});
