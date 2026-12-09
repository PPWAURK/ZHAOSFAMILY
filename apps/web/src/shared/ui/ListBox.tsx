"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import styles from "./ui.module.css";
import type { UiOption } from "./types";

type ListBoxProps = {
  options: UiOption[];
  value: string;
  onChange: (value: string) => void;
  /** Called on Escape / Tab so a parent popover can close. */
  onDismiss?: () => void;
  autoFocus?: boolean;
  id?: string;
  "aria-labelledby"?: string;
  className?: string;
};

function nextEnabled(options: UiOption[], from: number, step: 1 | -1): number {
  for (let i = from + step; i >= 0 && i < options.length; i += step) {
    if (!options[i].disabled) return i;
  }
  return from;
}

export default function ListBox({
  options,
  value,
  onChange,
  onDismiss,
  autoFocus = false,
  id,
  className,
  ...aria
}: ListBoxProps) {
  const rootRef = useRef<HTMLUListElement>(null);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const [active, setActive] = useState(Math.max(selectedIndex, 0));
  const optionId = (index: number): string => `${id ?? "listbox"}-opt-${index}`;

  useEffect(() => {
    if (autoFocus) rootRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: "nearest" });
  });

  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>): void {
    switch (event.key) {
      case "ArrowDown":
        setActive(nextEnabled(options, active, 1));
        break;
      case "ArrowUp":
        setActive(nextEnabled(options, active, -1));
        break;
      case "Home":
        setActive(nextEnabled(options, -1, 1));
        break;
      case "End":
        setActive(nextEnabled(options, options.length, -1));
        break;
      case "Enter":
      case " ":
        if (options[active] && !options[active].disabled) onChange(options[active].value);
        break;
      case "Escape":
      case "Tab":
        onDismiss?.();
        return;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <ul
      ref={rootRef}
      id={id}
      role="listbox"
      tabIndex={0}
      aria-activedescendant={optionId(active)}
      className={`${styles.listBox} ${className ?? ""}`}
      onKeyDown={handleKeyDown}
      {...aria}
    >
      {options.map((option, index) => (
        <li
          key={option.value}
          id={optionId(index)}
          role="option"
          aria-selected={option.value === value}
          aria-disabled={option.disabled || undefined}
          className={[
            styles.listItem,
            index === active ? styles.listItemActive : "",
            option.value === value ? styles.listItemSelected : "",
            option.disabled ? styles.listItemDisabled : "",
          ].join(" ")}
          onMouseMove={() => !option.disabled && setActive(index)}
          onClick={() => !option.disabled && onChange(option.value)}
        >
          {option.label}
        </li>
      ))}
    </ul>
  );
}
