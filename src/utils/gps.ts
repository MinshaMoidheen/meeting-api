/**
 * GPS utility functions for attendance location validation
 */

export interface Location {
  latitude: number;
  longitude: number;
}

export interface AttendanceLocation extends Location {
  radius: number; // in meters
}

/**
 * Calculate distance between two GPS coordinates using Haversine formula
 * @param firstCoordinate - First coordinate
 * @param secondCoordinate - Second coordinate
 * @returns Distance in meters
 */
export const calculateDistance = (firstCoordinate: Location, secondCoordinate: Location): number => {
  const earthRadiusInMeters = 6371e3; // Earth's radius in meters
  const firstLatitudeRadians = (firstCoordinate.latitude * Math.PI) / 180;
  const secondLatitudeRadians = (secondCoordinate.latitude * Math.PI) / 180;
  const latitudeDifferenceRadians = ((secondCoordinate.latitude - firstCoordinate.latitude) * Math.PI) / 180;
  const longitudeDifferenceRadians = ((secondCoordinate.longitude - firstCoordinate.longitude) * Math.PI) / 180;

  const haversineFormulaA =
    Math.sin(latitudeDifferenceRadians / 2) * Math.sin(latitudeDifferenceRadians / 2) +
    Math.cos(firstLatitudeRadians) * Math.cos(secondLatitudeRadians) * Math.sin(longitudeDifferenceRadians / 2) * Math.sin(longitudeDifferenceRadians / 2);
  const haversineFormulaC = 2 * Math.atan2(Math.sqrt(haversineFormulaA), Math.sqrt(1 - haversineFormulaA));

  return earthRadiusInMeters * haversineFormulaC; // Distance in meters
};

/**
 * Check if user location is within allowed attendance radius
 * @param userCurrentLocation - User's current GPS location
 * @param companyAttendanceLocation - Company's attendance location with radius
 * @returns boolean indicating if user is within radius
 */
export const isWithinAttendanceRadius = (
  userCurrentLocation: Location,
  companyAttendanceLocation: AttendanceLocation
): boolean => {
  const calculatedDistanceInMeters = calculateDistance(userCurrentLocation, companyAttendanceLocation);
  return calculatedDistanceInMeters <= companyAttendanceLocation.radius;
};

/**
 * Validate GPS coordinates
 * @param latitudeValue - Latitude value
 * @param longitudeValue - Longitude value
 * @returns boolean indicating if coordinates are valid
 */
export const isValidGPS = (latitudeValue: number, longitudeValue: number): boolean => {
  return (
    latitudeValue >= -90 &&
    latitudeValue <= 90 &&
    longitudeValue >= -180 &&
    longitudeValue <= 180 &&
    !isNaN(latitudeValue) &&
    !isNaN(longitudeValue)
  );
};

/**
 * Format distance for display
 * @param distanceInMetersValue - Distance in meters
 * @returns Formatted distance string
 */
export const formatDistance = (distanceInMetersValue: number): string => {
  if (distanceInMetersValue < 1000) {
    return `${Math.round(distanceInMetersValue)}m`;
  } else {
    return `${(distanceInMetersValue / 1000).toFixed(1)}km`;
  }
};
