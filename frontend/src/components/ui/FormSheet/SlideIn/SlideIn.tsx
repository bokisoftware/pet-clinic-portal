import './SlideIn.css';
import { forwardRef, type Ref } from 'react';
import Slide from '@mui/material/Slide';
import type { Props } from './SlideIn.types';

export const SlideIn = forwardRef(function SlideIn(props: Props, ref: Ref<unknown>) {
  return <Slide direction="left" ref={ref} className="slide-in" {...props} />;
});
