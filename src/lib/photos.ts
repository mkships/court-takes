import photos from "@/data/photos.json";

/** A player photo from Wikimedia Commons, cropped by us. The files are in public/players. */
export interface Photo {
  /** Our player id. */
  id: string;
  name: string;
  photographer: string;
  license: string;
  licenseUrl: string;
  /** The photo's own page on Wikimedia Commons. */
  source: string;
  /** The player without the background, for the court: public/players/<id>-cutout.webp. */
  cutout?: boolean;
}

export const PHOTOS: Photo[] = photos;

const byId = new Map(PHOTOS.map((photo) => [photo.id, photo]));

export const photoOf = (playerId: string) => byId.get(playerId);
