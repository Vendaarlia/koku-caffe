export const kitchenDataKey = ["kitchen", "data"] as const;
export const kitchenOrdersKey = [...kitchenDataKey, "orders"] as const;
export const kitchenStockKey = [...kitchenDataKey, "menu"] as const;
