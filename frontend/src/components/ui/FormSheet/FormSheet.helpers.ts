import { createElement, forwardRef, type Ref } from 'react';
import Slide from '@mui/material/Slide';
import type { SlideInProps } from './FormSheet.types';

export const SlideIn = forwardRef(function SlideFromRight(props: SlideInProps, ref: Ref<unknown>) {
  return createElement(Slide, { direction: 'left', ref, ...props });
});
