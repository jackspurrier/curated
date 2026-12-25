export type Album = {
  id: string;
  title: string;
  artist: string;
  artist_id?: string | null;
  year: number | null;
  artwork_url: string | null;
  track_count: number | null;
  kind: "LP" | "EP" | "Mixtape" | "Live" | "Unreleased";
  genre: string | null;
  spotify_url?: string | null;
  source?: string;
  source_url?: string | null;
  added_by?: string | null;
};

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  hue: number;
  top4: string[];
  onboarded: boolean;
  activity_seen_at?: string;
  is_admin?: boolean;
  og?: boolean; resident?: boolean; vip?: boolean;
  member_no?: number | null;
};

export type Log = {
  id: string;
  user_id: string;
  album_id: string;
  rating: number | null;
  /** The stars, fine-tuned to two decimals by "which is better?" picks. */
  score?: number | null;
  loved: boolean;
  review: string;
  listened_on: string;
  relisten: boolean;
  created_at: string;
  city?: string | null;
  country?: string | null;
  season?: "spring" | "summer" | "autumn" | "winter" | null;
  top_tracks?: string[];
  /** What got them about it: theme ids from lib/themes. */
  tags?: string[];
  /** Kept off the cypher. Still on the shelf and album page. */
  quiet?: boolean;
};

export type Artist = {
  id: string;
  name: string;
  genre: string | null;
  image: string | null;
};

export type FeedLog = Log & {
  profiles: Pick<Profile, "username" | "display_name" | "hue"> & { og?: boolean; resident?: boolean; vip?: boolean; };
  albums: Album;
  log_likes: Reaction[];
  log_comments?: { count: number }[];
  replies?: Comment[];
};

export type Reaction = { user_id: string; emoji?: string; profiles?: { display_name: string } | null };

export type Comment = {
  id: string;
  log_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles: Pick<Profile, "username" | "display_name" | "hue"> & { og?: boolean; resident?: boolean; vip?: boolean; };
  comment_reactions?: Reaction[];
};
