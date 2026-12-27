import { describe, expect, it } from 'vitest';
import { render, screen } from '../../../test/render';
import type { FacilityWithDistance } from '../../../types/models';
import { FacilityMap, MAP_ZOOM, projectToMapPixel } from './FacilityMap';

function facility(
  id: string,
  name: string,
  location?: { latitude: number; longitude: number },
): FacilityWithDistance {
  return {
    id,
    userId: `user-${id}`,
    name,
    type: 'pharmacy',
    ...(location
      ? {
          location: {
            address: `${name} address`,
            city: 'Test City',
            latitude: location.latitude,
            longitude: location.longitude,
          },
        }
      : {}),
  };
}

describe('FacilityMap', () => {
  it('projects a known coordinate to the expected tile-grid pixel', () => {
    expect(projectToMapPixel(0, 0, 0, 0, MAP_ZOOM)).toEqual({ x: 256, y: 256 });
    expect(projectToMapPixel(0, 0, 0, 0, 1)).toEqual({ x: 256, y: 256 });
  });

  it('projects neighbouring coordinates with the same Web Mercator scale as the tiles', () => {
    const pixel = projectToMapPixel(51.52, -0.15, 51.505, -0.09, MAP_ZOOM);

    expect(pixel).not.toBeNull();
    expect(pixel?.x).toBeCloseTo(150.1867, 3);
    expect(pixel?.y).toBeCloseTo(150.62, 3);
  });

  it('lists unlocated facilities instead of drawing markers for them', () => {
    render(
      <FacilityMap
        facilities={[
          facility('located', 'Apollo Pharmacy', { latitude: 0, longitude: 0 }),
          facility('unlocated', 'Unlocated Clinic'),
        ]}
      />,
    );

    expect(screen.getByRole('button', { name: 'Marker for Apollo Pharmacy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Marker for Unlocated Clinic' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Facilities without a published location' })).toBeInTheDocument();
    expect(screen.getByText('Unlocated Clinic')).toBeInTheDocument();
    expect(screen.getByText('Location not published')).toBeInTheDocument();
  });

  it('hides markers outside the map and reports how many are not shown', () => {
    render(
      <FacilityMap
        facilities={[
          facility('inside', 'Inside Pharmacy', { latitude: 0, longitude: 0 }),
          facility('outside', 'Outside Pharmacy', { latitude: 0, longitude: 90 }),
        ]}
      />,
    );

    expect(screen.getByRole('button', { name: 'Marker for Inside Pharmacy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Marker for Outside Pharmacy' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 more facility outside the map');
  });
});
