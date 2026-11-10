import { createElement } from 'react';
import type { ReactNode } from 'react';
import { getPresentationLanguage, translatePresentationText } from './presentationRuntime';

interface HostProps {
  element: string;
  elementProps: Record<string, unknown> | null;
}
/**
 * React-managed display boundary for the imported UI. String children and
 * accessibility copy are localized, never event handlers, option identifiers,
 * input values, student records, calculations, refs, or domain state.
 *
 * Keeping a stable React component (rather than mutating the DOM) preserves
 * input focus, component state, and React's normal reconciliation on a switch.
 */
export function LocalizedHost({ element, elementProps }: HostProps) {
  const language = getPresentationLanguage();
  const t = translatePresentationText;
  const props = { ...elementProps };
  const translate = props.translate !== 'no' && !['script', 'style', 'code', 'pre'].includes(element);
  const children = props.children;
  if (translate) {
    const localize = (value: unknown): unknown => typeof value === 'string' ? t(value) : Array.isArray(value) ? value.map(localize) : value;
    props.children = localize(children);
    for (const name of ['title', 'placeholder', 'aria-label', 'aria-description', 'alt']) {
      if (typeof props[name] === 'string') props[name] = t(props[name] as string);
    }
    // An implicit <option> value must stay its original value, not its label.
    if (element === 'option' && props.value == null && typeof children === 'string') props.value = children;
  }
  if (element === 'input' && ['password', 'email', 'number', 'tel'].includes(String(props.type))) props.dir ??= 'ltr';
  if (element === 'input' && props.autoComplete === 'username') props.dir ??= 'ltr';
  if (language === 'ar' && typeof props.className === 'string' && props.className.includes('font-mono')) props.dir ??= 'ltr';
  const { children: renderChildren, ...hostProps } = props;
  return renderChildren === undefined || (Array.isArray(renderChildren) && renderChildren.length === 0)
    ? createElement(element, hostProps)
    : createElement(element, { ...hostProps, children: renderChildren as ReactNode });
}
