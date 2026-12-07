import { sceneFor } from './scene';

describe('sceneFor', () => {
  it('uses the sunrise picture in the early morning', () => {
    expect(sceneFor('2026-12-01T06:30:00Z')).toBe('images/scene-sunset.jpg');
  });

  it('uses the day picture around midday', () => {
    expect(sceneFor('2026-12-01T12:00:00Z')).toBe('images/scene-day.jpg');
  });

  it('uses the sunset picture in the evening', () => {
    expect(sceneFor('2026-12-01T18:15:00Z')).toBe('images/scene-sunset.jpg');
  });

  it('uses the night picture late at night', () => {
    expect(sceneFor('2026-12-01T23:45:00Z')).toBe('images/scene-night.jpg');
    expect(sceneFor('2026-12-01T02:00:00Z')).toBe('images/scene-night.jpg');
  });

  it('falls back to the day picture for text that is not a date', () => {
    expect(sceneFor('nonsense')).toBe('images/scene-day.jpg');
  });
});
