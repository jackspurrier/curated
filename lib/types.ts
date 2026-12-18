export type Album = {
  id: string;
  title: string;
  artist: string;
  year: number | null;
  artwork_url: string | null;
  track_count: number | null;
  kind: "LP" | "EP";
  genre: string | null;
  spotify_url?: string | null;
};

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  hue: number;
  top4: string[];
  onboarded: boolean;
};

export type Log = {
  id: string;
  user_id: string;
  album_id: string;
  rating: number | null;
  loved: boolean;
  review: string;
  listened_on: string;
  relisten: boolean;
  created_at: string;
};

export type FeedLog = Log & {
  profiles: Pick<Profile, "username" | "display_name" | "hue">;
  albums: Album;
  log_likes: { user_id: string }[];
};
