/**
 * Whether the mobile app can scan a resident's wristband during a round. While it cannot, requiring the scan would
 * stop every dose (the server answers RESIDENT_MISMATCH without a token), so the console does not offer to turn the
 * requirement ON; a requirement that is already on can still be turned OFF. Set to true when the scanner ships.
 */
export const RESIDENT_SCAN_READY: boolean = false;
