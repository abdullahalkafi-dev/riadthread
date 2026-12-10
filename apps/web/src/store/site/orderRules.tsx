'use client';

import { createContext, useContext } from 'react';
import type { SettingsInput } from '@riad/shared';

/** The minimum order set in the dashboard Settings. kg 0 means there is no weight minimum. */
export type OrderRules = SettingsInput['minimumOrder'];

const OrderRulesContext = createContext<OrderRules>({ kg: 0, showPieceWeight: false });

export const OrderRulesProvider = OrderRulesContext.Provider;
export const useOrderRules = () => useContext(OrderRulesContext);
