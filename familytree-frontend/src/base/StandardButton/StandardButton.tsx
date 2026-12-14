import { Button, Spinner } from "react-bootstrap";
import classNames from "classnames";
import { ReactNode } from "react";

export interface StandardButtonProps {
  label: ReactNode;
  type?: "button" | "submit";
  variant?: "primary" | "outline-secondary" | "danger" | "link";
  onClick?: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

const StandardButton = ({
  label,
  type = "button",
  variant = "primary",
  onClick,
  isLoading,
  disabled,
  className,
  ariaLabel,
}: StandardButtonProps) => (
  <Button
    type={type}
    variant={variant}
    onClick={onClick}
    disabled={disabled || isLoading}
    className={classNames("standard_button", className)}
    aria-label={ariaLabel}
  >
    {isLoading ? <Spinner size="sm" animation="border" role="status" aria-label="Loading" /> : label}
  </Button>
);

export default StandardButton;
