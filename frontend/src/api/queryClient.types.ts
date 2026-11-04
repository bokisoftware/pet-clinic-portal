import '@tanstack/react-query';

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { refresh?: 'manual' };
    mutationMeta: { refresh?: 'none' };
  }
}
