// Route state passed between event management and creation so applied filters survive the round trip.

export type CatalogNavigation = { filters?: string | null; created?: boolean };
