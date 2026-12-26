import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NodeScreenBadge } from './NodeScreens';

describe('NodeScreenBadge（工程の中に出る画面名）', () => {
  it('つかんで工程を動かせる（工程の中央に出るので、ここで動かせないと真ん中をつかめない）', () => {
    render(<NodeScreenBadge screens={[{ id: '1', order: 0, slug: 'S-21', label: '概算見積', imageUrl: null, figmaUrl: null, hasScreenshot: false }]} />);
    expect(screen.getAllByText(/概算見積/)[0].closest('.nodrag')).toBeNull();
  });
});
