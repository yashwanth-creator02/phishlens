import * as React from "react";

type RefreshContextValue = {
  refreshKey: number;
  refreshing: boolean;
  triggerRefresh: () => void;
  setRefreshing: (busy: boolean) => void;
};

const RefreshContext = React.createContext<RefreshContextValue | null>(null);

const NOOP_REFRESH: RefreshContextValue = {
  refreshKey: 0,
  refreshing: false,
  triggerRefresh: () => {},
  setRefreshing: () => {},
};

export function RefreshProvider({ children }: { children: React.ReactNode }) {
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);

  const triggerRefresh = React.useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const value = React.useMemo(
    () => ({ refreshKey, refreshing, triggerRefresh, setRefreshing }),
    [refreshKey, refreshing, triggerRefresh],
  );

  return (
    <RefreshContext.Provider value={value}>{children}</RefreshContext.Provider>
  );
}

export function useRefresh(): RefreshContextValue {
  return React.useContext(RefreshContext) ?? NOOP_REFRESH;
}
