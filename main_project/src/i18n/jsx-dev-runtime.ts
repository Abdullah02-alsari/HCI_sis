import { jsxDEV as originalJsxDev } from 'react/jsx-dev-runtime';
import { LocalizedHost } from './LocalizedHost';
export { Fragment } from 'react/jsx-dev-runtime';
export type { JSX } from 'react/jsx-dev-runtime';

export const jsxDEV: typeof originalJsxDev = (type, props, key, staticChildren, source, self) => typeof type === 'string'
  ? originalJsxDev(LocalizedHost, { element: type, elementProps: props }, key, staticChildren, source, self)
  : originalJsxDev(type, props, key, staticChildren, source, self);
