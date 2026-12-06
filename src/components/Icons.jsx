import React from "react";

const base = (size = 18, className = "") => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className,
  "aria-hidden": true,
});

export const ArrowRightIcon = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
);

export const ArrowUpRightIcon = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M7 17 17 7" />
    <path d="M8 7h9v9" />
  </svg>
);

export const ShieldIcon = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3 5 6v6c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" />
    <path d="m9.5 12 1.8 1.8 3.6-3.8" />
  </svg>
);

export const LockIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const EyeIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const PassportIcon = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="4" y="3" width="16" height="18" rx="2.5" />
    <circle cx="12" cy="10.5" r="3.2" />
    <path d="M8.8 10.5h6.4" />
    <path d="M12 7.3a5 5 0 0 1 0 6.4" />
    <path d="M9 17h6" />
  </svg>
);

export const PhoneIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M11 18h2" />
  </svg>
);

export const CpuIcon = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <rect x="6" y="6" width="12" height="12" rx="2" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
    <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
  </svg>
);

export const SparkIcon = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
  </svg>
);

export const CheckIcon = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="m5 12.5 4.2 4.2L19 7" />
  </svg>
);

export const CopyIcon = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

export const SearchIcon = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const MenuIcon = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

export const CloseIcon = ({ size = 20, className }) => (
  <svg {...base(size, className)}>
    <path d="M6 6 18 18M18 6 6 18" />
  </svg>
);

export const GlobeIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.6 9h16.8M3.6 15h16.8" />
    <path d="M12 3a13.5 13.5 0 0 0 0 18 13.5 13.5 0 0 0 0-18Z" />
  </svg>
);

export const BlocksIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
    <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
  </svg>
);

export const UsersIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19a6 6 0 0 1 12 0" />
    <circle cx="16.5" cy="9" r="2.5" />
    <path d="M16.5 14.5a4.8 4.8 0 0 1 4.5 4.5" />
  </svg>
);

export const FlameIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3c.5 3.2-2.5 5-2.5 8a3.5 3.5 0 0 0 7 0c0-2-1-3.5-1.5-4.5 2.4 1.2 4 3.7 4 6.5a7 7 0 1 1-14 0c0-4 3-7 7-10Z" />
  </svg>
);

export const ScaleIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 3v18M5 7h14M6 7 3.5 13h5L6 7ZM18 7l-2.5 6h5L18 7ZM8 21h8" />
  </svg>
);

export const TerminalIcon = ({ size = 18, className }) => (
  <svg {...base(size, className)}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="m7.5 10 3 2.5-3 2.5M12.5 15h4" />
  </svg>
);

export const AppleIcon = ({ size = 18, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M16.365 12.697c-.026-2.55 2.08-3.776 2.175-3.837-1.186-1.735-3.033-1.966-3.688-1.993-1.568-.159-3.063.924-3.86.924-.796 0-2.025-.9-3.329-.876-1.713.025-3.293.997-4.174 2.532-1.78 3.089-.455 7.665 1.279 10.172.848 1.227 1.858 2.605 3.185 2.555 1.279-.051 1.762-.827 3.307-.827 1.545 0 1.98.827 3.329.801 1.374-.025 2.244-1.249 3.085-2.48.973-1.422 1.374-2.8 1.398-2.871-.031-.013-2.681-1.029-2.707-4.1ZM13.84 5.217c.705-.854 1.18-2.043 1.05-3.217-1.016.041-2.245.677-2.974 1.531-.653.756-1.225 1.964-1.071 3.123 1.132.088 2.29-.575 2.995-1.437Z" />
  </svg>
);

export const AndroidIcon = ({ size = 18, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M17.523 15.341a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm-11.046 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm11.405-6.02 1.997-3.46a.416.416 0 1 0-.721-.416l-2.022 3.503a12.157 12.157 0 0 0-10.272 0L4.842 5.445a.416.416 0 1 0-.721.416l1.997 3.46C2.688 11.186.343 14.658 0 18.761h24c-.344-4.103-2.689-7.575-6.118-9.44Z" />
  </svg>
);
