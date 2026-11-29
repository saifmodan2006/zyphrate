import type { ReactNode } from 'react';

export const fmt = (value: number | null | undefined, digits = 1) =>
  value == null
    ? 'Unavailable'
    : value.toLocaleString(undefined, {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
      });
export function PageTitle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="page-title">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
export function Card({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel page-panel">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
