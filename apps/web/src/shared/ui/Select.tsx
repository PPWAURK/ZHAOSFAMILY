"use client";

import { Children, isValidElement, useCallback, useId, useRef, useState } from "react";
import type { KeyboardEvent, OptionHTMLAttributes, ReactElement, ReactNode } from "react";

import { useFieldIds } from "./Field";
import ListBox from "./ListBox";
import styles from "./ui.module.css";
import type { UiOption } from "./types";
import { useDismissOnOutsidePress } from "./useDismiss";
import { usePopoverStyle } from "./usePopoverStyle";

/** Collects <option> elements (also nested in fragments/arrays) into UiOption[]. */
function optionsFromChildren(children: ReactNode): UiOption[] {
  const result: UiOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<
      OptionHTMLAttributes<HTMLOptionElement> & { children?: ReactNode }
    >;
    if (element.type === "option") {
      const { value, disabled, children: label } = element.props;
      result.push({ value: String(value ?? label ?? ""), label, disabled });
    } else if (element.props.children) {
      result.push(...optionsFromChildren(element.props.children));
    }
  });
  return result;
}

type SelectProps = {
  /** Either pass `options`, or plain <option> children like a native <select>. */
  options?: UiOption[];
  children?: ReactNode;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Accessible name when the select is not inside a <Field>. */
  "aria-label"?: string;
  id?: string;
};

export default function Select({
  options: optionsProp,
  children,
  value: rawValue,
  onChange,
  placeholder = "",
  disabled = false,
  className,
  id,
  "aria-label": ariaLabel,
}: SelectProps) {
  const options = optionsProp ?? optionsFromChildren(children);
  const value = String(rawValue);
  const ids = useFieldIds();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  const close = useCallback((): void => {
    setOpen(false);
  }, []);
  useDismissOnOutsidePress(rootRef, open, close);
  const popoverStyle = usePopoverStyle(triggerRef, open, 268, close);

  function pick(next: string): void {
    onChange(next);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKey(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
    }
  }

  return (
    <div ref={rootRef} className={`${styles.popRoot} ${className ?? ""}`}>
      <button
        ref={triggerRef}
        type="button"
        id={id ?? ids?.controlId}
        className={`${styles.input} ${styles.trigger}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={ids ? ids.labelId : undefined}
        aria-label={ids ? undefined : ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleTriggerKey}
      >
        <span className={selected ? "" : styles.placeholder}>{selected?.label ?? placeholder}</span>
        <span className={styles.caret} aria-hidden="true" />
      </button>
      {open && popoverStyle ? (
        <div className={styles.popover} style={popoverStyle}>
          <ListBox
            autoFocus
            id={listId}
            options={options}
            value={value}
            onChange={pick}
            onDismiss={() => {
              close();
              triggerRef.current?.focus();
            }}
            aria-labelledby={ids?.labelId}
          />
        </div>
      ) : null}
    </div>
  );
}
