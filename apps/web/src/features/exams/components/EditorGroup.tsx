import type { ReactNode } from "react";

import editor from "./TemplateEditor.module.css";

/** A numbered block of the template editor. */
export default function EditorGroup({
  step,
  title,
  children,
}: {
  step: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={editor.group}>
      <h3 className={editor.groupTitle}>
        <span className={editor.step}>{step}</span>
        {title}
      </h3>
      <div className={editor.groupBody}>{children}</div>
    </section>
  );
}
