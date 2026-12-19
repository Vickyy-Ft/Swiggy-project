import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Svg({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 17 17 7M8.5 7H17v8.5" />
    </Svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
  );
}

export function GridIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </Svg>
  );
}

export function UsersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.4 19.2c.5-3.1 2.7-4.8 5.6-4.8s5.1 1.7 5.6 4.8" />
      <path d="M15.4 5.4a3.2 3.2 0 0 1 0 5.2M17.6 14.7c1.9.6 3.1 2.1 3.4 4.5" />
    </Svg>
  );
}

export function TrendIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 17.5 9 12l3.4 3.4 8.1-8.1" />
      <path d="M15.4 7.3h5.1v5.1" />
    </Svg>
  );
}

export function TruckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 6.5h10.2v10H3.5zM13.7 10h3.6l3.2 3.1v3.4h-6.8z" />
      <circle cx="7.2" cy="18.2" r="1.9" />
      <circle cx="17.2" cy="18.2" r="1.9" />
    </Svg>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3.6 8.2 4.2-8.2 4.2-8.2-4.2L12 3.6Z" />
      <path d="m4.4 12 7.6 3.9 7.6-3.9M4.4 16.2l7.6 3.9 7.6-3.9" />
    </Svg>
  );
}

export function QuoteIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M9.8 6.2c-3 1.1-4.9 3.7-4.9 7.1 0 2.8 1.6 4.5 3.8 4.5 2 0 3.5-1.4 3.5-3.4 0-1.9-1.3-3.2-3.1-3.2-.3 0-.6 0-.8.1.4-1.6 1.7-2.9 3.4-3.6L9.8 6.2Zm8.9 0c-3 1.1-4.9 3.7-4.9 7.1 0 2.8 1.6 4.5 3.8 4.5 2 0 3.5-1.4 3.5-3.4 0-1.9-1.3-3.2-3.1-3.2-.3 0-.6 0-.8.1.4-1.6 1.7-2.9 3.4-3.6l-1.9-1.5Z" />
    </svg>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.7" />
      <path d="M12 10.6v5.2M12 7.8h.01" />
    </Svg>
  );
}
