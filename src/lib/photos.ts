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
  /**
   * The player without the background, for the court: public/players/<id>-cutout.webp. Where the photo ends at an arm or a
   * racket, this says on which side, because that edge has to meet the edge of the court.
   */
  cutout?: boolean | string;
}

export const PHOTOS: Photo[] = photos;

const byId = new Map(PHOTOS.map((photo) => [photo.id, photo]));

/**
 * True when a link to the credits page is enough credit on a picture that leaves the site. Version 4.0 of the Creative
 * Commons licences says so. Older ones ask for the photographer's name with every copy.
 */
export const creditByLink = ({ license }: Pick<Photo, "license">) => /4\.0$|^CC0|^public domain$/i.test(license);

export const photoOf = (playerId: string) => byId.get(playerId);
