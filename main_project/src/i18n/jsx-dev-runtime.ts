import { jsxDEV as originalJsxDev } from 'react/jsx-dev-runtime';
import { LocalizedHost } from './LocalizedHost';
import { Children } from 'react';
import type { ReactNode } from 'react';
export { Fragment } from 'react/jsx-dev-runtime';
export type { JSX } from 'react/jsx-dev-runtime';

const localizedProps = (props: unknown) => props && typeof props === 'object'
  ? { ...(props as Record<string, unknown>), children: Children.toArray((props as { children?: ReactNode }).children) }
  : props;

export const jsxDEV: typeof originalJsxDev = (type, props, key, staticChildren, source, self) => typeof type === 'string'
  ? originalJsxDev(LocalizedHost, { element: type, elementProps: localizedProps(props) }, key, false, source, self)
  : originalJsxDev(type, props, key, staticChildren, source, self);
