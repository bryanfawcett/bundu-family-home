/** The smallest file that the server takes for a photo, 3 by 2 pixels. */
export const PHOTO = new Uint8Array([
  // Start, and where it was taken
  0xff, 0xd8, 0xff, 0xe1, 0, 11, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x47, 0x50, 0x53,
  // Size
  0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 17, 0,
  // Picture, and end
  0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 1, 2, 3, 0xff, 0xd9,
]);
