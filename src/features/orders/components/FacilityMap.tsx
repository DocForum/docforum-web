import type { FacilityWithDistance } from '../../../types/models';
import { useT } from '../../../i18n/useT';
import styles from './FacilityFinder.module.css';

interface FacilityMapProps {
  facilities: FacilityWithDistance[];
  selectedFacilityId?: string | null;
  onMarkerClick?: (facility: FacilityWithDistance) => void;
  userCoords?: { latitude: number; longitude: number } | null;
}

export const MAP_ZOOM = 13;
export const TILE_SIZE = 256;
export const MAP_GRID_TILES = 3;
export const MAP_GRID_PIXELS = TILE_SIZE * MAP_GRID_TILES;

const DEFAULT_CENTER = { latitude: 51.505, longitude: -0.09 };
const MAX_LATITUDE = 85.05112878;

function lonToTile(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * Math.pow(2, zoom);
}

function latToTile(lat: number, zoom: number): number {
  const radians = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) *
    Math.pow(2, zoom)
  );
}

function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -MAX_LATITUDE &&
    latitude <= MAX_LATITUDE &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export interface MapPixel {
  x: number;
  y: number;
}

export function projectToMapPixel(
  latitude: number,
  longitude: number,
  centerLatitude: number,
  centerLongitude: number,
  zoom = MAP_ZOOM,
): MapPixel | null {
  if (!isValidCoordinate(latitude, longitude) || !isValidCoordinate(centerLatitude, centerLongitude)) {
    return null;
  }

  const tileX = lonToTile(longitude, zoom);
  const tileY = latToTile(latitude, zoom);
  const originTileX = Math.floor(lonToTile(centerLongitude, zoom)) - 1;
  const originTileY = Math.floor(latToTile(centerLatitude, zoom)) - 1;

  return {
    x: (tileX - originTileX) * TILE_SIZE,
    y: (tileY - originTileY) * TILE_SIZE,
  };
}

export function isInsideMap(pixel: MapPixel): boolean {
  return pixel.x >= 0 && pixel.x <= MAP_GRID_PIXELS && pixel.y >= 0 && pixel.y <= MAP_GRID_PIXELS;
}

function pixelToPercent(pixel: MapPixel): { left: string; top: string } {
  return {
    left: `${(pixel.x / MAP_GRID_PIXELS) * 100}%`,
    top: `${(pixel.y / MAP_GRID_PIXELS) * 100}%`,
  };
}

export function FacilityMap({
  facilities,
  selectedFacilityId,
  onMarkerClick,
  userCoords,
}: FacilityMapProps) {
  const t = useT();
  const firstLocated = facilities.find(
    (facility) =>
      facility.location &&
      isValidCoordinate(facility.location.latitude, facility.location.longitude),
  );
  const centerLat =
    userCoords && isValidCoordinate(userCoords.latitude, userCoords.longitude)
      ? userCoords.latitude
      : (firstLocated?.location?.latitude ?? DEFAULT_CENTER.latitude);
  const centerLng =
    userCoords && isValidCoordinate(userCoords.latitude, userCoords.longitude)
      ? userCoords.longitude
      : (firstLocated?.location?.longitude ?? DEFAULT_CENTER.longitude);

  const centerTileX = Math.floor(lonToTile(centerLng, MAP_ZOOM));
  const centerTileY = Math.floor(latToTile(centerLat, MAP_ZOOM));

  const tiles: { x: number; y: number; key: string }[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tiles.push({
        x: centerTileX + dx,
        y: centerTileY + dy,
        key: `${MAP_ZOOM}-${centerTileX + dx}-${centerTileY + dy}`,
      });
    }
  }

  const userPixel =
    userCoords && isValidCoordinate(userCoords.latitude, userCoords.longitude)
      ? projectToMapPixel(userCoords.latitude, userCoords.longitude, centerLat, centerLng)
      : null;
  const visibleUserPixel = userPixel && isInsideMap(userPixel) ? userPixel : null;

  const located = facilities.flatMap((facility) => {
    if (!facility.location) return [];
    const pixel = projectToMapPixel(
      facility.location.latitude,
      facility.location.longitude,
      centerLat,
      centerLng,
    );
    return pixel ? [{ facility, pixel }] : [];
  });
  const visibleFacilities = located.filter(({ pixel }) => isInsideMap(pixel));
  const outsideCount = located.length - visibleFacilities.length;
  const unlocated = facilities.filter((facility) => !facility.location);

  return (
    <div
      className={styles.mapColumn}
      role="region"
      aria-label={t('facilityMap.region', 'Interactive map of nearby facilities')}
    >
      <div className={styles.mapWrapper}>
        <div className={styles.mapTilesGrid} aria-hidden="true">
          {tiles.map((tile) => (
            <img
              key={tile.key}
              src={`https://tile.openstreetmap.org/${MAP_ZOOM}/${tile.x}/${tile.y}.png`}
              alt=""
              className={styles.tileImg}
              loading="lazy"
            />
          ))}
        </div>

        <div className={styles.mapOverlays}>
          {visibleUserPixel && (
            <div
              className={styles.marker}
              style={pixelToPercent(visibleUserPixel)}
              title={t('facilityMap.yourLocation', 'Your location (in memory only)')}
            >
              <div
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  background: '#2563eb',
                  border: '3px solid #ffffff',
                  boxShadow: '0 0 0 2px rgba(37,99,235,0.4)',
                }}
              />
              <span className={styles.markerLabel} style={{ background: '#2563eb', color: '#ffffff' }}>
                {t('facilityMap.you', 'You')}
              </span>
            </div>
          )}

          {visibleFacilities.map(({ facility, pixel }) => {
            const isSelected = facility.id === selectedFacilityId;

            return (
              <div
                key={facility.id}
                className={`${styles.marker} ${isSelected ? styles.markerActive : ''}`}
                style={pixelToPercent(pixel)}
                onClick={() => onMarkerClick?.(facility)}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={t('facilityMap.markerLabel', 'Marker for {name}', { name: facility.name })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onMarkerClick?.(facility);
                  }
                }}
              >
                <div className={styles.pin}>
                  <span className={styles.pinIcon}>{facility.type === 'pharmacy' ? '💊' : '🔬'}</span>
                </div>
                <span className={styles.markerLabel}>{facility.name}</span>
              </div>
            );
          })}
        </div>

        <div className={styles.mapAttribution}>
          {t('facilityMap.attributionPrefix', '©')}{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            {t('facilityMap.attributionLink', 'OpenStreetMap')}
          </a>{' '}
          {t('facilityMap.attributionSuffix', 'contributors')}
        </div>
      </div>

      {outsideCount > 0 && (
        <p className={styles.mapNote} role="status">
          {t(
            'facilityMap.outsideMap',
            '{count, plural, one {# more facility outside the map} other {# more facilities outside the map}}',
            { count: outsideCount },
          )}
        </p>
      )}

      {unlocated.length > 0 && (
        <div className={styles.unlocated}>
          <h3 className={styles.unlocatedHeading}>
            {t('facilityMap.unlocatedHeading', 'Facilities without a published location')}
          </h3>
          <ul className={styles.unlocatedList}>
            {unlocated.map((facility) => (
              <li key={facility.id}>
                <span className={styles.unlocatedName}>{facility.name}</span>{' '}
                <span className={styles.unlocatedStatus}>
                  {t('facilityMap.locationNotPublished', 'Location not published')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
