import type { Listing } from "./listing-types";
import type { Block, Booking, Contact } from "../features/booking-model";
import type { ListingDraft } from "../features/workspace-listings";

export type Role = "personal" | "business";
export type User = { id: string; name: string; email: string; phone: string; role: Role; emailVerified: boolean };
export type Review = { id: string; listingId: string; author: string; rating: number; body: string; reply: string; bookingId: string; tags?: string[]; reported?: boolean };
export type Message = { id: string; thread: string; customerId?: string; businessId?: string; listingId?: string; sender: Role | "support"; at: string; text: string };
export type WorkspaceListing = { businessId: string; entry: Listing; status: "Published" | "Paused" | "Removed" };
export type Announcement = { id: string; businessId?: string; title: string; body: string; status: "Draft" | "Published" | "Scheduled"; audience: string; date: string };
export type Preferences = Record<string, string | boolean>;
export type Onboarding = {
  step: number; name: string; category: string; customCategory?: string; complete: boolean;
  verificationId?: string; verificationStatus?: "submitted" | "approved" | "rejected";
};
export type PrivateData = { saved: string[]; following: string[]; read: string[]; settings: Preferences; workspaceSettings: Preferences; onboarding: Onboarding };
export type PublicProfile = { id: string; name: string; settings: Preferences; verified: boolean; role: Role };
export type ReviewReply = { id: string; businessName: string; reply: string; at: string };
export type Availability = Pick<Booking, "id" | "listingId" | "date" | "time" | "duration" | "status">;
export type State = PrivateData & {
  user: User | null; bookings: Booking[]; availability: Availability[]; blocks: Block[]; bookingContacts: Record<string, Contact>;
  messages: Message[]; reviews: Review[]; listings: WorkspaceListing[]; listingDrafts: ListingDraft[];
  announcements: Announcement[]; profiles: Record<string, PublicProfile>;
  messageProfiles: Record<string, { name: string; photo: string }>; reviewReplies: ReviewReply[];
};

export const emptyPrivate: PrivateData = {
  saved: [], following: [], read: [], settings: {}, workspaceSettings: {},
  onboarding: { step: 0, name: "", category: "", complete: false },
};
export const emptyState: State = {
  ...emptyPrivate, user: null, bookings: [], availability: [], blocks: [], bookingContacts: {}, messages: [],
  reviews: [], listings: [], listingDrafts: [], announcements: [], profiles: {}, messageProfiles: {}, reviewReplies: [],
};
export const collections = ["listings", "listingDrafts", "bookings", "blocks", "reviews", "messages", "announcements"] as const;
export type Collection = typeof collections[number];
export type Change = { kind: Collection; id: string; value: unknown | null };
export type StateMutation = { private?: Partial<PrivateData>; records?: Change[] };
