interface LogoProps {
  className?: string;
}

export function Logo({ className = "w-8 h-8" }: LogoProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="100" height="100" rx="12" fill="#000000" />
      <text
        x="50"
        y="50"
        fontFamily="Arial, sans-serif"
        fontSize="48"
        fontWeight="bold"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FCD34D"
      >
        TR
      </text>
    </svg>
  );
}
