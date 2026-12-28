"use client";
import { Check, GraduationCap } from "lucide-react";
import { tr } from "./languages";

export type College = { name: string; domains: string[] };
const fold = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
export function CollegeField({
  value,
  choose,
  colleges,
  locked = false,
  showDomains = false,
}: {
  value: string;
  choose: (s: string) => void;
  colleges: College[];
  locked?: boolean;
  showDomains?: boolean;
}) {
  const selected = colleges.find((c) => fold(c.name) === fold(value));
  const suggestions = colleges
    .filter((c) => fold(c.name).includes(fold(value)))
    .slice(0, 5);
  return (
    <div className="collegeEntry">
      <label>
        {tr("College name")}
        <div className="collegeInput">
          <GraduationCap aria-hidden="true" />
          <input
            name="college"
            type="text"
            autoComplete="organization"
            maxLength={120}
            required
            minLength={2}
            value={value}
            readOnly={locked}
            onChange={(e) => choose(e.target.value)}
            placeholder={tr("Enter your college name")}
          />
          {selected && <Check aria-hidden="true" />}
        </div>
      </label>
      {!selected && colleges.length > 0 && (
        <div
          className="collegeOptions"
          role="group"
          aria-label={tr("Available colleges")}
        >
          {(suggestions.length ? suggestions : colleges.slice(0, 3)).map(
            (c) => (
              <button type="button" key={c.name} onClick={() => choose(c.name)}>
                {c.name}
              </button>
            ),
          )}
        </div>
      )}
      {showDomains && selected && selected.domains.length > 0 && (
        <small>{selected.domains.map((d) => "@" + d).join(" · ")}</small>
      )}
    </div>
  );
}
