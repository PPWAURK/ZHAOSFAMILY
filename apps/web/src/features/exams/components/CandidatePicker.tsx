"use client";

import { useState, type FormEvent } from "react";
import type { ExamSessionCandidate } from "@zhao/types";

import { Checkbox, Field, Select, TextField } from "@/shared/ui";

import { fetchRestaurants } from "@/features/stores/services/restaurantsApi";

import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import type { ExamSessionCopy } from "../constants/exam-session-copy";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { addRegistrations, fetchCandidates } from "../services/examSessionsApi";
import roster from "./Roster.module.css";

type CandidatePickerProps = {
  sessionId: number;
  copy: ExamSessionCopy;
  lang: ExamUiLanguage;
  onAdded: () => void;
};

/** Examiner searches employees by store / position / name and adds them to the roster. */
export default function CandidatePicker({ sessionId, copy, lang, onAdded }: CandidatePickerProps) {
  const text = copy.registration;
  const stores = useAsyncData(fetchRestaurants, []);
  const [restaurantId, setRestaurantId] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [name, setName] = useState("");
  const [results, setResults] = useState<ExamSessionCandidate[] | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const addable = (results ?? []).filter((c) => !c.isRegistered);

  const search = async (event?: FormEvent) => {
    event?.preventDefault();
    setIsBusy(true);
    setError(null);
    setMessage(null);
    try {
      setResults(
        await fetchCandidates({
          sessionId,
          restaurantId: restaurantId ? Number(restaurantId) : undefined,
          jobRole: jobRole.trim() || undefined,
          q: name.trim() || undefined,
        }),
      );
      setSelected(new Set());
    } catch (reason) {
      setError(describeExamError(reason, lang));
    } finally {
      setIsBusy(false);
    }
  };

  const toggle = (id: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected(selected.size === addable.length ? new Set() : new Set(addable.map((c) => c.id)));

  const addSelected = async () => {
    setIsBusy(true);
    setError(null);
    try {
      const { added } = await addRegistrations(sessionId, [...selected]);
      setMessage(text.added(added));
      onAdded();
      await search();
    } catch (reason) {
      setError(describeExamError(reason, lang));
      setIsBusy(false);
    }
  };

  return (
    <div className={roster.picker}>
      <h3>{text.addTitle}</h3>
      <form className={roster.searchRow} onSubmit={(event) => void search(event)}>
        <Field label={text.allStores}>
          <Select value={restaurantId} onChange={setRestaurantId}>
            <option value="">{text.allStores}</option>
            {(stores.data ?? []).map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={text.searchRole}>
          <TextField value={jobRole} onChange={(e) => setJobRole(e.target.value)} />
        </Field>
        <Field label={text.searchName}>
          <TextField value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <button type="submit" className={styles.button} disabled={isBusy}>
          {text.search}
        </button>
      </form>
      {results?.length === 0 ? <p className={styles.muted}>{text.noResults}</p> : null}
      {results?.length ? (
        <div className={roster.results}>
          <div className={roster.resultsBar}>
            <button type="button" className={styles.button} onClick={toggleAll}>
              {text.selectAll}
            </button>
            <button
              type="button"
              className={styles.buttonPrimary}
              disabled={isBusy || selected.size === 0}
              onClick={() => void addSelected()}
            >
              {text.addSelected(selected.size)}
            </button>
          </div>
          <div className={roster.resultList}>
            {results.map((c) => {
              const isOn = c.isRegistered || selected.has(c.id);
              const rowClass = c.isRegistered
                ? roster.resultDone
                : isOn
                  ? roster.resultSelected
                  : "";
              return (
                <div
                  key={c.id}
                  className={`${roster.resultRow} ${rowClass}`}
                  onClick={(event) => {
                    // The whole row toggles; the checkbox's own label handles itself.
                    if (c.isRegistered || (event.target as HTMLElement).closest("label")) return;
                    toggle(c.id);
                  }}
                >
                  <Checkbox
                    aria-label={c.name}
                    disabled={c.isRegistered}
                    checked={isOn}
                    onChange={() => toggle(c.id)}
                  />
                  <strong>{c.name}</strong>
                  <span>{c.restaurant.name}</span>
                  <span className={roster.position}>{c.jobRole ?? "—"}</span>
                  <span className={styles.muted}>{c.isRegistered ? text.alreadyAdded : ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {message ? <p className={roster.message}>{message}</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}
