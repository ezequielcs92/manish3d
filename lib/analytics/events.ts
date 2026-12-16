export const analyticsEvents = ["page_view", "add_to_cart", "whatsapp_click", "instagram_click", "order_created"] as const;

export type AnalyticsEvent = (typeof analyticsEvents)[number];
