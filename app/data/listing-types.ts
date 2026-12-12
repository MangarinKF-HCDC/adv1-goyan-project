export type CategoryId = "default" | "flights" | "stays" | "cars" | "salons" | "restaurants" | "workplaces";
export type ServiceOption = { id: string; name: string; price: number; duration: number };
export type Listing = {
  id: string; name: string; category: string; categoryId: CategoryId; city: string; rating: number;
  price: number; priceLabel: string; image: string; imageAlt: string; description: string; summary?: string;
  services: ServiceOption[]; attributes: Record<string, string>; capacity: number;
  closedDays: number[]; times: string[]; weeklyTimes?: Record<string, string[]>; gallery?: { src: string; alt: string }[];
  offer?: string; featured?: boolean; businessId?: string; filterable?: boolean;
  policies?: { cancellation: string; instructions: string; cancellationHours?: number }; customFields?: { name: string; type: string }[];
};
