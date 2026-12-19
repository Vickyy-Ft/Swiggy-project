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

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={
        "inline-flex shrink-0 items-center justify-center rounded-[11px] bg-brand text-ink shadow-[inset_0_-2px_0_rgba(31,26,23,0.16)] " +
        (className ?? "h-9 w-9")
      }
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-[64%] w-[64%]" fill="none" aria-hidden="true">
        <path d="M4.2 12.2h15.6a7.8 7.8 0 0 1-15.6 0Z" fill="currentColor" />
        <path
          d="M8.3 8.6c.8-1 .8-2 0-3.1M12 8.6c.8-1 .8-2 0-3.1M15.7 8.6c.8-1 .8-2 0-3.1"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <path d="M9.2 20.2h5.6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M18 8.5a6 6 0 0 0-12 0c0 6.5-2.7 8.2-2.7 8.2h17.4S18 15 18 8.5Z" />
      <path d="M13.8 20.4a2.1 2.1 0 0 1-3.6 0" />
    </Svg>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8.2 3.2v3.4M15.8 3.2v3.4" />
      <path d="M8 14h2M14 14h2M8 17.2h2" />
    </Svg>
  );
}

export function BagIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5.5 8.5h13l1 11.2a1.8 1.8 0 0 1-1.8 2H6.3a1.8 1.8 0 0 1-1.8-2l1-11.2Z" />
      <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
    </Svg>
  );
}

export function StarIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3.4l2.65 5.4 5.95.86-4.3 4.2 1.02 5.93L12 17.03 6.68 19.8l1.02-5.94-4.3-4.2 5.95-.86L12 3.4Z" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 9.2l6 6 6-6" />
    </Svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.8 12.6l4.7 4.7L19.2 6.8" />
    </Svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4v4.8l3.1 1.9" />
    </Svg>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20l4.2-1 10-10a2 2 0 0 0 0-2.8l-.4-.4a2 2 0 0 0-2.8 0l-10 10L4 20Z" />
      <path d="M13.5 6.5l4 4" />
    </Svg>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 16V4.5M7.5 9 12 4.5 16.5 9" />
      <path d="M4.5 15.5v2.4A2.1 2.1 0 0 0 6.6 20h10.8a2.1 2.1 0 0 0 2.1-2.1v-2.4" />
    </Svg>
  );
}

export function SparkleIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9L12 3.5Z" />
      <path d="M18.6 15.8l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" />
    </Svg>
  );
}

export function TicketIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8.2a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.6a2.2 2.2 0 0 0 0 4.4v1.6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.6a2.2 2.2 0 0 0 0-4.4V8.2Z" />
      <path d="M14.5 7.5v1.8M14.5 11.1v1.8M14.5 14.7v1.8" />
    </Svg>
  );
}

export function TerminalIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.2" y="4.5" width="17.6" height="15" rx="2.6" />
      <path d="M7.4 9.6l3 2.6-3 2.6M12.6 15h4" />
    </Svg>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3.2l7.2 2.8v5.3c0 4.4-3 7.8-7.2 9.5-4.2-1.7-7.2-5.1-7.2-9.5V6L12 3.2Z" />
      <path d="M8.8 12.2l2.2 2.2 4.2-4.4" />
    </Svg>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Svg>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 17 17 7M8.5 7H17v8.5" />
    </Svg>
  );
}
