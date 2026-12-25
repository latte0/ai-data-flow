import { describe, expect, it } from 'vitest';
import type { KpiDto } from '@/lib/kpis';
import { achievementRate } from './kpi-format';

const kpi = (direction: KpiDto['direction'], values: [number | null, number | null, number | null]) =>
  ({ direction, baselineValue: values[0], targetValue: values[1], currentValue: values[2] }) as KpiDto;

describe('achievementRate', () => {
  it('維持: 目標どおりで 100%、上でも下でも外れた分だけ下がる', () => {
    expect(achievementRate(kpi('MAINTAIN', [null, 50, 50]))).toBe(100);
    expect(achievementRate(kpi('MAINTAIN', [null, 50, 60]))).toBe(80);
    expect(achievementRate(kpi('MAINTAIN', [null, 50, 40]))).toBe(80);
    expect(achievementRate(kpi('MAINTAIN', [null, 50, 200]))).toBe(0);
  });

  it('維持: 基準値があっても、目標からの外れだけで見る', () => {
    expect(achievementRate(kpi('MAINTAIN', [50, 50, 45]))).toBe(90);
    expect(achievementRate(kpi('MAINTAIN', [40, 50, 60]))).toBe(80);
  });

  it('維持: 目標が 0 のときは、0 なら 100%、それ以外は計算しない', () => {
    expect(achievementRate(kpi('MAINTAIN', [null, 0, 0]))).toBe(100);
    expect(achievementRate(kpi('MAINTAIN', [null, 0, 3]))).toBeNull();
  });

  it('増やす・減らす指標は今までどおり', () => {
    expect(achievementRate(kpi('INCREASE', [0, 100, 40]))).toBe(40);
    expect(achievementRate(kpi('INCREASE', [null, 100, 150]))).toBe(100);
    expect(achievementRate(kpi('DECREASE', [20, 10, 15]))).toBe(50);
    expect(achievementRate(kpi('DECREASE', [null, 10, 20]))).toBe(50);
  });
});
