export type PopperState = {
  rects: { reference: { y: number; height: number } };
  elements: { popper: HTMLElement };
};

export type PopperStep = { state: PopperState };
